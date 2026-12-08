/*
 * File:    RegisterRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Fields submitted when a new resident registers.
 */


package com.floodwatch.controller;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;


/**
 * Resident sign-up details submitted to POST /api/auth/register.
 *
 * @param email       resident email address
 * @param password    chosen password (8 to 72 characters)
 * @param displayName name displayed in the interface
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record RegisterRequest
(
    @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(min = 8) @Size(max = 72) String password, @NotBlank @Size(min = 2) @Size(max = 100) String displayName
) {


}