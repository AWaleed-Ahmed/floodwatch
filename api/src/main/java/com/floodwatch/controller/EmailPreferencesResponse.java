/*
 * File:    EmailPreferencesResponse.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: The caller's flood alert email setting.
 */


package com.floodwatch.controller;


/**
 * Whether alert emails are on for the caller, and the sign-up address they are sent to.
 *
 * @param enabled true when alert emails are sent
 * @param email   the caller's own sign-up address
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record EmailPreferencesResponse
(
    boolean enabled,
    String email
) {


}