/*
 * File:    LoggingEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Logs delivery suppression instead of sending when no email API key is set.
 */


package com.floodwatch.integration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


/**
 * Fallback sender used when EMAIL_API_KEY or EMAIL_FROM is empty, such as in local runs and CI. It logs only
 * the delivery decision, never the message or its unsubscribe link.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class LoggingEmailSender implements EmailSender {


    private static final Logger LOG = LoggerFactory.getLogger(LoggingEmailSender.class);

    /**
     * Logs that an email was suppressed without including any message data.
     *
     * @param message the email that would be sent
     */


    @Override
    public void send
    (
        EmailMessage message
    ) {
        LOG.info("Email not sent (EMAIL_API_KEY or EMAIL_FROM is empty).");
    }

    /**
     * Describes the sender for the startup log.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "logging only (set EMAIL_API_KEY and EMAIL_FROM to send real emails)";
    }
}