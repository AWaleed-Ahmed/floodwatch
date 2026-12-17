/*
 * File:    DemoWeekEmailResponse.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Answer of POST /api/admin/alerts/demo-week-email.
 */


package com.floodwatch.controller;


/**
 * Confirms that the 7-day demo email was handed to the email provider.
 *
 * @param sentTo address the email was sent to
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record DemoWeekEmailResponse
(
    String sentTo
) {


}