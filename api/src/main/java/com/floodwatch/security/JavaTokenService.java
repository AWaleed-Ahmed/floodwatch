/*
 * File:    JavaTokenService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Issues and verifies signed HS256 JWT access tokens inside the Java backend.
 */


package com.floodwatch.security;

import com.floodwatch.config.AppProperties;
import com.floodwatch.model.Role;
import com.floodwatch.model.User;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;


/**
 * Issues and verifies stateless HS256 JWT tokens so user authentication is handled entirely
 * by the Java API without calling an external auth provider.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
public class JavaTokenService implements AccessTokenVerifier {


    private static final Duration TOKEN_TTL = Duration.ofHours(24);
    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String HEADER_JSON = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    private static final String FALLBACK_SECRET = "floodwatch-local-development-signing-key";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final byte[] signingKey;
    private final JsonMapper json;
    private final Clock clock;

    /**
     * Creates the token service using AUTH_SECRET, falling back to SUPABASE_SERVICE_KEY or a local key.
     *
     * @param props application properties
     * @param json  JSON mapper
     * @param clock source of the current time
     */


    public JavaTokenService
    (
        AppProperties props,
        JsonMapper json,
        Clock clock
    ) {
        this.signingKey = deriveKey(resolveSecret(props));
        this.json = json;
        this.clock = clock;
    }

    /**
     * Issues a signed 24-hour JWT for the given user.
     *
     * @param user authenticated user
     * @return token string and expiration timestamp
     */


    public IssuedToken issueToken
    (
        User user
    ) {
        Instant issuedAt = clock.instant();
        Instant expiresAt = issuedAt.plus(TOKEN_TTL);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", user.id());
        payload.put("username", user.username());
        payload.put("displayName", user.displayName());
        payload.put("role", user.role().name());
        if (user.teamId() != null)
        {
            payload.put("teamId", user.teamId());
        }
        payload.put("iat", issuedAt.getEpochSecond());
        payload.put("exp", expiresAt.getEpochSecond());

        String headerPart = URL_ENCODER.encodeToString(HEADER_JSON.getBytes(StandardCharsets.UTF_8));
        String payloadPart = URL_ENCODER.encodeToString(json.writeValueAsBytes(payload));
        String signingInput = headerPart + "." + payloadPart;
        String signaturePart = URL_ENCODER.encodeToString(sign(signingInput));
        return new IssuedToken(signingInput + "." + signaturePart, expiresAt);
    }

    /**
     * Verifies a signed JWT and resolves its User claims.
     *
     * @param token bearer token
     * @return the user, or empty when invalid or expired
     */


    @Override
    public Optional<User> userForToken
    (
        String token
    ) {
        if (token == null || token.isBlank())
        {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3)
        {
            return Optional.empty();
        }
        try
        {
            String signingInput = parts[0] + "." + parts[1];
            byte[] providedSig = URL_DECODER.decode(parts[2]);
            byte[] expectedSig = sign(signingInput);
            if (!MessageDigest.isEqual(providedSig, expectedSig))
            {
                return Optional.empty();
            }
            byte[] payloadBytes = URL_DECODER.decode(parts[1]);
            JsonNode claims = json.readTree(payloadBytes);
            long exp = claims.path("exp").asLong(0L);
            if (exp <= clock.instant().getEpochSecond())
            {
                return Optional.empty();
            }
            String id = textOrNull(claims.get("sub"));
            String username = textOrNull(claims.get("username"));
            String displayName = textOrNull(claims.get("displayName"));
            String roleText = textOrNull(claims.get("role"));
            String teamId = textOrNull(claims.get("teamId"));
            if (id == null || username == null || displayName == null || roleText == null)
            {
                return Optional.empty();
            }
            return Optional.of(new User(id, username, displayName, Role.valueOf(roleText), teamId));
        }
        catch (IllegalArgumentException | JacksonException e)
        {
            return Optional.empty();
        }
    }

    /**
     * Chooses the configured HMAC secret text without exposing empty defaults.
     *
     * @param props application settings
     * @return secret string
     */


    private static String resolveSecret
    (
        AppProperties props
    ) {
        if (props.auth() != null && props.auth().secret() != null && !props.auth().secret().isBlank())
        {
            return props.auth().secret().trim();
        }
        if (props.storage() != null && props.storage().supabaseKey() != null && !props.storage().supabaseKey().isBlank())
        {
            return props.storage().supabaseKey().trim();
        }
        return FALLBACK_SECRET;
    }

    /**
     * Derives a 256-bit key from the configured secret string.
     *
     * @param secret raw secret string
     * @return 32-byte key
     */


    private static byte[] deriveKey
    (
        String secret
    ) {
        try
        {
            return MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8));
        }
        catch (GeneralSecurityException e)
        {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    /**
     * Computes an HMAC-SHA256 signature for the token signing input.
     *
     * @param input header.payload text
     * @return raw HMAC digest
     */


    private byte[] sign
    (
        String input
    ) {
        try
        {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(signingKey, HMAC_ALGORITHM));
            return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
        }
        catch (GeneralSecurityException e)
        {
            throw new IllegalStateException("HmacSHA256 unavailable", e);
        }
    }

    /**
     * Reads a non-blank text claim or returns null.
     *
     * @param node JSON field
     * @return trimmed string or null
     */


    private static String textOrNull
    (
        JsonNode node
    ) {
        if (node == null || node.isNull())
        {
            return null;
        }
        String text = node.asString();
        return text == null || text.isBlank() ? null : text.trim();
    }


    /**
     * Signed token value together with its expiration timestamp.
     *
     * @param token     JWT string
     * @param expiresAt expiration instant
     * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
     */


    public record IssuedToken
    (
        String token,
        Instant expiresAt
    ) {


    }
}