/*
 * File:    AuthResponse.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Token and user profile returned after login or resident registration.
 */


package com.floodwatch.controller;

import java.time.Instant;


/**
 * Signed session returned to the frontend upon successful sign-in or registration.
 *
 * @param token     signed JWT bearer token
 * @param expiresAt token expiration instant
 * @param user      caller's public profile
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record AuthResponse
(
    String token,
    Instant expiresAt,
    MeResponse user
) {


}