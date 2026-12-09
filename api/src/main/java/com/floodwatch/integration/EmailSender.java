/*
 * File:    EmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Strategy interface for delivering one email.
 */


package com.floodwatch.integration;


/**
 * Delivers one email. BrevoEmailSender sends it through the Brevo HTTP API; LoggingEmailSender only writes it
 * to the log, for local runs and tests without an API key.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public interface EmailSender {


    /**
     * Sends one email.
     *
     * @param message the email to send
     * @throws EmailDeliveryException when the email could not be delivered
     */


    void send
    (
        EmailMessage message
    );

    /**
     * Describes where emails go, for the startup log.
     *
     * @return short description without any secret
     */


    String describe();
}