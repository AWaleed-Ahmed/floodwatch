/*
 * File:    UserAccount.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stored user account row in the Supabase users table.
 */


package com.floodwatch.model;

import java.time.Instant;


/**
 * Full user account stored in PostgreSQL, including the BCrypt password hash. Never returned
 * directly from an API endpoint; use toUser() when exposing identity to callers.
 *
 * @param id           unique user id
 * @param email        lowercase email address used for sign-in
 * @param username     unique short login handle
 * @param passwordHash BCrypt hash of the user's password
 * @param displayName  name shown in the interface
 * @param role         application role
 * @param teamId       assigned rescue team id for responders, or null
 * @param createdAt    when the account was created
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record UserAccount
(
    String id, String email, String username, String passwordHash, String displayName,
    Role role,
    String teamId,
    Instant createdAt
) {


    /**
     * Converts this stored account into a safe runtime User without the password hash.
     *
     * @return public user identity
     */


    public User toUser() {
        return new User(id, username, displayName, role, teamId);
    }

    /**
     * Formats the account without exposing the password hash in logs.
     *
     * @return safe summary string
     */


    @Override
    public String toString() {
        return "UserAccount[id=" + id + ", email=" + email + ", username=" + username + ", role=" + role + ", teamId=" + teamId + "]";
    }
}