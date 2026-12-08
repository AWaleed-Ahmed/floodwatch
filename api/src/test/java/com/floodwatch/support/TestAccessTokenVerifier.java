/*
 * File:    TestAccessTokenVerifier.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Resolves test-only tokens and delegates real Java JWTs in the test profile.
 */


package com.floodwatch.support;

import com.floodwatch.model.Role;
import com.floodwatch.model.User;
import com.floodwatch.security.AccessTokenVerifier;
import com.floodwatch.security.JavaTokenService;
import java.util.Locale;
import java.util.Optional;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;


/**
 * Resolves deterministic tokens issued by TestLogins in the test profile and delegates signed
 * Java JWTs to JavaTokenService so registration and login endpoints can be tested end-to-end.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
@Primary
@Profile("test")
public class TestAccessTokenVerifier implements AccessTokenVerifier {


    private final JavaTokenService javaTokens;

    /**
     * Creates the test token verifier.
     *
     * @param javaTokens real JWT verifier for non-test-prefix tokens
     */


    public TestAccessTokenVerifier
    (
        JavaTokenService javaTokens
    ) {
        this.javaTokens = javaTokens;
    }

    /**
     * Maps a test token to its seeded account, or verifies a real Java JWT.
     *
     * @param token access token
     * @return the matching user, or empty for an unknown or invalid token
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
        if (!token.startsWith("test."))
        {
            return javaTokens.userForToken(token);
        }
        String username = token.substring("test.".length()).toLowerCase(Locale.ROOT);
        Role role;
        String displayName;
        String teamId = null;
        switch (username)
        {
            case "resident1" -> {
                role = Role.RESIDENT;
                displayName = "Resident One";
            }
            case "resident2" -> {
                role = Role.RESIDENT;
                displayName = "Resident Two";
            }
            case "responder1" -> {
                role = Role.RESPONDER;
                displayName = "Responder One";
                teamId = "team-01";
            }
            case "coordinator1" -> {
                role = Role.COORDINATOR;
                displayName = "Coordinator One";
            }
            case "admin1" -> {
                role = Role.ADMIN;
                displayName = "Admin One";
            }
            default -> {
                return Optional.empty();
            }
        }
        return Optional.of(new User("user-" + username, username, displayName, role, teamId));
    }
}