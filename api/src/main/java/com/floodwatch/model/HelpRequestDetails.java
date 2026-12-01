/*
 * File:    HelpRequestDetails.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Details of a resident help request stored with an incident.
 */


package com.floodwatch.model;


/**
 * The information that distinguishes a citizen request from a staff report.
 *
 * @param people number of people needing help
 * @param need requested help category
 * @param phone optional contact visible on staff incident endpoints
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record HelpRequestDetails
(
    int people,
    Need need,
    String phone
) {


    /**
     * Categories a resident can select when requesting help.
     *
     * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
     */


    public enum Need {


        RESCUE, MEDICAL, SUPPLIES, SHELTER
    }
}