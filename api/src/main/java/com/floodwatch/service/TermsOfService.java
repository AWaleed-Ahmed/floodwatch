/*
 * File:    TermsOfService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Holds the version of the Terms of Service that new residents accept when they sign up.
 */


package com.floodwatch.service;


/**
 * The current Terms of Service version. The web Terms page shows the same version, and sign-up sends it back,
 * so the backend knows exactly which text the resident agreed to. Change it whenever the terms text changes.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public final class TermsOfService {


    public static final String CURRENT_VERSION = "2026-12-09";

    /**
     * Prevents instances; this class only holds a constant.
     */


    private TermsOfService() {
    }
}