/*
 * File:    EmailMessage.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: One email ready to send to one recipient.
 */


package com.floodwatch.integration;


/**
 * One email to one recipient, with a plain-text and an HTML body and the one-click unsubscribe address
 * that mail apps show as an "Unsubscribe" button.
 *
 * @param to             recipient address
 * @param toName         recipient name
 * @param subject        subject line
 * @param text           plain-text body
 * @param html           HTML body
 * @param unsubscribeUrl address that turns alert emails off with one POST request, or null when there is no subscription
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record EmailMessage
(
    String to, String toName, String subject, String text, String html, String unsubscribeUrl
) {


    /**
     * Formats the message without the recipient address, so logs never hold it by accident.
     *
     * @return safe summary string
     */


    @Override
    public String toString() {
        return "EmailMessage[subject=" + subject + "]";
    }
}