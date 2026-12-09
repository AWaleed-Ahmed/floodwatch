/*
 * File:    StaffAccountResponse.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Public details of a staff account shown to administrators without exposing credentials.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Role;


/**
 * Staff account summary returned to administrators. Never includes password hashes.
 *
 * @param id          unique user id
 * @param email       account email address
 * @param username    login handle
 * @param displayName name shown in FloodWatch
 * @param role        assigned application role
 * @param teamId      responder team id, or null when not assigned to a team
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record StaffAccountResponse
(
    String id, String email, String username, String displayName,
    Role role,
    String teamId
) {


}