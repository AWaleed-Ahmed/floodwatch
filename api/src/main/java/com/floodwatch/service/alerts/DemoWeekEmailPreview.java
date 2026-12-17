/*
 * File:    DemoWeekEmailPreview.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: What the 7-day demo email would send, shown before the administrator confirms.
 */


package com.floodwatch.service.alerts;


/**
 * The planned 7-day demo email. It holds counts only, never addresses.
 *
 * @param subject    subject line of the email
 * @param recipients accounts that will get the email
 * @param skipped    accounts with email alerts off
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record DemoWeekEmailPreview
(
    String subject,
    int recipients, int skipped
) {


}