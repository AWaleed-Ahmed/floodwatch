/*
 * File:    DemoWeekEmailResult.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Outcome of sending the 7-day demo email.
 */


package com.floodwatch.service.alerts;


/**
 * Counts of the 7-day demo emails. It never holds addresses.
 *
 * @param sent    emails the provider accepted
 * @param failed  emails that could not be sent
 * @param skipped accounts with email alerts off
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record DemoWeekEmailResult
(
    int sent, int failed, int skipped
) {


}