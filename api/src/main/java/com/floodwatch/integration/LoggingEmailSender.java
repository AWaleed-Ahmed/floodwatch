/*
 * File:    LoggingEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Writes emails to the log instead of sending them when no email API key is set.
 */


package com.floodwatch.integration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;


/**
 * Fallback sender used when EMAIL_API_KEY or EMAIL_FROM is empty, such as in local runs and CI. It logs the
 * subject and plain-text body, including the unsubscribe link, and masks the recipient address.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class LoggingEmailSender implements EmailSender {


    private static final Logger LOG = LoggerFactory.getLogger(LoggingEmailSender.class);

    /**
     * Logs the email instead of sending it.
     *
     * @param message the email that would be sent
     */


    @Override
    public void send
    (
        EmailMessage message
    ) {
        LOG.info("Email not sent (EMAIL_API_KEY or EMAIL_FROM is empty). It would go to {}\nSubject: {}\nUnsubscribe: {}\n\n{}",
                maskAddress(message.to()), message.subject(), message.unsubscribeUrl(), message.text());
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

    /**
     * Hides most of an email address, keeping its first letter and domain.
     *
     * @param address email address
     * @return masked address such as a***@example.com
     */


    static String maskAddress
    (
        String address
    ) {
        if (address == null)
        {
            return "***";
        }
        int at = address.indexOf('@');
        if (at < 1)
        {
            return "***";
        }
        return address.charAt(0) + "***" + address.substring(at);
    }
}