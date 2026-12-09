/*
 * File:    EmailDeliveryException.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Signals that an email could not be handed to the email API.
 */


package com.floodwatch.integration;


/**
 * Thrown when the email API refuses a message or cannot be reached.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class EmailDeliveryException extends RuntimeException {


    /**
     * Creates the exception with a message and the original cause.
     *
     * @param message what went wrong
     * @param cause   the exception that caused the failure
     */


    public EmailDeliveryException
    (
        String message,
        Throwable cause
    ) {
        super(message, cause);
    }
}