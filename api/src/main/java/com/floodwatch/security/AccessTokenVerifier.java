/*
 * File:    AccessTokenVerifier.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Resolves a verified access token to its FloodWatch user.
 */


package com.floodwatch.security;

import com.floodwatch.model.User;
import java.util.Optional;


/**
 * Resolves a valid access token to an application user.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public interface AccessTokenVerifier {


    /**
     * Finds the user represented by a valid token.
     *
     * @param token access token
     * @return the user, or empty when the token is invalid
     */


    Optional<User> userForToken
    (
        String token
    );
}