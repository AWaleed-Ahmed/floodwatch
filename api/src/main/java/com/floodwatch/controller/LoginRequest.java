/*
 * File:    LoginRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Credentials submitted when signing in.
 */


package com.floodwatch.controller;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;


/**
 * Email or username and password submitted to POST /api/auth/login.
 *
 * @param email    email address or username
 * @param password raw password
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record LoginRequest
(
    @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 72) String password
) {


}