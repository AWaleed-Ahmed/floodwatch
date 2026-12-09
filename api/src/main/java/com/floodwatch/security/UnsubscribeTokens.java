/*
 * File:    UnsubscribeTokens.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Creates and checks the signed tokens in one-click email unsubscribe links.
 */


package com.floodwatch.security;

import com.floodwatch.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;


/**
 * Signs a user id so an unsubscribe link works without signing in, while nobody can forge a link for
 * another user. The token is the Base64URL user id, a dot, and an HMAC-SHA256 signature made with a key derived
 * from the same secret as login tokens but kept separate from it, so a login token can never pass as an
 * unsubscribe token or the other way round. Unsubscribe links do not expire.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
public class UnsubscribeTokens {


    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String KEY_PURPOSE = "floodwatch-email-unsubscribe|";
    private static final int MAX_TOKEN_LENGTH = 512;
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final byte[] signingKey;

    /**
     * Creates the token service from the application's signing secret.
     *
     * @param props application settings holding the signing secret
     */


    public UnsubscribeTokens
    (
        AppProperties props
    ) {
        this.signingKey = JavaTokenService.deriveKey(KEY_PURPOSE + JavaTokenService.resolveSecret(props));
    }

    /**
     * Creates the unsubscribe token for one user.
     *
     * @param userId id of the user the link belongs to
     * @return URL-safe signed token
     */


    public String tokenFor
    (
        String userId
    ) {
        String idPart = URL_ENCODER.encodeToString(userId.getBytes(StandardCharsets.UTF_8));
        return idPart + "." + URL_ENCODER.encodeToString(sign(idPart));
    }

    /**
     * Checks a token and returns the user id it was made for.
     *
     * @param token token taken from an unsubscribe link
     * @return the user id, or empty when the token is missing, malformed or wrongly signed
     */


    public Optional<String> userIdFor
    (
        String token
    ) {
        if (token == null || token.isBlank() || token.length() > MAX_TOKEN_LENGTH)
        {
            return Optional.empty();
        }
        String[] parts = token.trim().split("\\.");
        if (parts.length != 2 || parts[0].isEmpty())
        {
            return Optional.empty();
        }
        try
        {
            byte[] provided = URL_DECODER.decode(parts[1]);
            if (!MessageDigest.isEqual(provided, sign(parts[0])))
            {
                return Optional.empty();
            }
            return Optional.of(new String(URL_DECODER.decode(parts[0]), StandardCharsets.UTF_8));
        }
        catch (IllegalArgumentException e)
        {
            return Optional.empty();
        }
    }

    /**
     * Signs text with the unsubscribe key.
     *
     * @param input text to sign
     * @return HMAC-SHA256 signature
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
}