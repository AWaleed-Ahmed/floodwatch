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
 * Resident sign-up details submitted to POST /api/auth/register. Clicking Sign up accepts the Terms of Service,
 * so the web form sends acceptTerms as true together with the terms version it showed.
 *
 * @param email        resident email address, which also receives flood alert emails
 * @param password     chosen password (8 to 72 characters)
 * @param displayName  name displayed in the interface
 * @param areaId       Islamabad sector whose flood alerts the resident wants
 * @param termsVersion version of the Terms of Service shown on the sign-up form
 * @param acceptTerms  true when the resident accepted the Terms of Service by signing up
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record RegisterRequest
(
    @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(min = 8) @Size(max = 72) String password, @NotBlank @Size(min = 2) @Size(max = 100) String displayName, @NotBlank @Size(max = 100) String areaId, @Size(max = 40) String termsVersion,
    Boolean acceptTerms
) {


}