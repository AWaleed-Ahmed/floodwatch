/*
 * File:    TestLogins.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Creates deterministic test tokens so Spring tests can call protected endpoints offline.
 */


package com.floodwatch.support;

import java.util.Locale;
import org.springframework.test.web.servlet.MockMvc;


/**
 * Helper that returns a test-only token for a seeded demo account.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public final class TestLogins {


    /**
     * Not meant to be created; use the static method.
     */


    private TestLogins() {
    }

    /**
     * Creates a test token for a seeded account.
     *
     * @param mvc      unused compatibility parameter retained for existing test callers
     * @param username the demo account name
     * @param password the demo account password
     * @return the test-only token
     * @throws IllegalArgumentException when the account or password is not a seeded test identity
     */


    public static String tokenFor
    (
        MockMvc mvc,
        String username, String password
    ) {
        String normalized = username.trim().toLowerCase(Locale.ROOT);
        if (!normalized.matches("(?:resident[12]|responder1|coordinator1|admin1)")
                || !password.equals(normalized + "-demo"))
        {
            throw new IllegalArgumentException("Unknown test account or password.");
        }
        return "test." + normalized;
    }
}