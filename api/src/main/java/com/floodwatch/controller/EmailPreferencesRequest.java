/*
 * File:    EmailPreferencesRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Body of a request that turns alert emails on or off.
 */


package com.floodwatch.controller;

import jakarta.validation.constraints.NotNull;


/**
 * New flood alert email setting for the caller.
 *
 * @param enabled true to send alert emails, false to stop them
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record EmailPreferencesRequest
(
    @NotNull Boolean enabled
) {


}