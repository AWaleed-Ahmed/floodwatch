/*
 * File:    FakeEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Test email sender that records messages and can fail for chosen addresses.
 */


package com.floodwatch.support;

import com.floodwatch.integration.EmailDeliveryException;
import com.floodwatch.integration.EmailMessage;
import com.floodwatch.integration.EmailSender;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;


/**
 * Keeps every email it is asked to send instead of sending it. Addresses added with failFor make send throw,
 * to check that one failed email does not stop the others.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class FakeEmailSender implements EmailSender {


    private final List<EmailMessage> sent = new ArrayList<>();
    private final Set<String> failing = new HashSet<>();

    /**
     * Records the email, or throws when its address was marked as failing.
     *
     * @param message the email to send
     * @throws EmailDeliveryException when the address was marked as failing
     */


    @Override
    public synchronized void send
    (
        EmailMessage message
    ) {
        if (failing.contains(message.to()))
        {
            throw new EmailDeliveryException("Simulated email API failure", new IllegalStateException("test"));
        }
        sent.add(message);
    }

    /**
     * Describes the fake sender.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "fake test sender";
    }

    /**
     * Makes every later email to an address fail.
     *
     * @param address address whose emails should fail
     */


    public synchronized void failFor
    (
        String address
    ) {
        failing.add(address);
    }

    /**
     * Returns the emails recorded so far.
     *
     * @return copy of the recorded emails, oldest first
     */


    public synchronized List<EmailMessage> sent() {
        return List.copyOf(sent);
    }

    /**
     * Returns the recipient addresses recorded so far.
     *
     * @return recipient addresses, oldest first
     */


    public synchronized List<String> recipients() {
        return sent.stream().map(message -> message.to()).toList();
    }
}