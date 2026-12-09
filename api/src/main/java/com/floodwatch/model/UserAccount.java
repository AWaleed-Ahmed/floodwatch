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
 * @param createdAt       when the account was created
 * @param termsVersion    version of the Terms of Service the user accepted, or null for accounts made before terms existed
 * @param termsAcceptedAt when the user accepted those terms, or null
 * @param emailAlerts     true when flood alerts may be emailed to the account address; null or false means off
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record UserAccount
(
    String id, String email, String username, String passwordHash, String displayName,
    Role role,
    String teamId,
    Instant createdAt,
    String termsVersion,
    Instant termsAcceptedAt,
    Boolean emailAlerts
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
     * Tells whether flood alerts may be emailed to this account: the user accepted the terms and has not turned emails off.
     *
     * @return true when alert emails may be sent
     */


    public boolean wantsEmailAlerts() {
        return Boolean.TRUE.equals(emailAlerts) && termsAcceptedAt != null;
    }

    /**
     * Returns a copy of this account with email alerts turned on or off.
     *
     * @param enabled true to send alert emails, false to stop them
     * @return the updated account
     */


    public UserAccount withEmailAlerts
    (
        boolean enabled
    ) {
        return new UserAccount(id, email, username, passwordHash, displayName, role, teamId, createdAt, termsVersion, termsAcceptedAt, enabled);
    }

    /**
     * Formats the account without exposing the password hash in logs.
     *
     * @return safe summary string
     */


    @Override
    public String toString() {
        return "UserAccount[id=" + id + ", email=" + email + ", username=" + username + ", role=" + role + ", teamId=" + teamId + ", emailAlerts=" + emailAlerts + "]";
    }
}