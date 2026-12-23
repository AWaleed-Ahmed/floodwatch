/*
 * File:    CreateStaffAccountRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Validated details for an administrator-created responder or coordinator account.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;


/**
 * Details for a staff account created through Supabase Auth by an administrator.
 *
 * @param email       email address used to sign in
 * @param password    initial password provided to the staff member
 * @param displayName name shown in FloodWatch
 * @param role        permitted staff role, RESPONDER or COORDINATOR
 * @param teamId      response team a responder belongs to, optional and refused for a coordinator
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record CreateStaffAccountRequest
(
    @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(min = 8) @Size(max = 72) String password, @NotBlank @Size(min = 2) @Size(max = 100) String displayName,
    @NotNull Role role,
    @Size(max = 100) String teamId
) {


}