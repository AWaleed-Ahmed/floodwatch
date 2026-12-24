/*
 * File:    MailpitEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Hands emails to a local Mailpit inbox so they can be read without sending real mail.
 */


package com.floodwatch.integration;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;


/**
 * Posts each email to the Mailpit send API. Mailpit keeps the message in its own web inbox and never delivers it,
 * so alert emails can be tried locally with any recipient.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class MailpitEmailSender implements EmailSender {


    private final RestClient http;
    private final String apiUrl;
    private final String fromAddress;
    private final String fromName;

    /**
     * Creates the sender.
     *
     * @param http        shared HTTP client with timeouts
     * @param apiUrl      Mailpit send endpoint
     * @param fromAddress sender address shown in the inbox
     * @param fromName    sender name
     */


    public MailpitEmailSender
    (
        RestClient http,
        String apiUrl, String fromAddress, String fromName
    ) {
        this.http = http;
        this.apiUrl = apiUrl;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
    }

    /**
     * Stores one email in the Mailpit inbox.
     *
     * @param message the email to store
     * @throws EmailDeliveryException when Mailpit refuses the email or is not running
     */


    @Override
    public void send
    (
        EmailMessage message
    ) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("From", Map.of("Email", fromAddress, "Name", fromName));
        body.put("To", List.of(Map.of("Email", message.to(), "Name", message.toName())));
        body.put("Subject", message.subject());
        body.put("Text", message.text());
        body.put("HTML", message.html());
        body.put("Headers", Map.of(
                "List-Unsubscribe", "<" + message.unsubscribeUrl() + ">",
                "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));
        try
        {
            http.post()
                    .uri(apiUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        }
        catch (RestClientException e)
        {
            throw new EmailDeliveryException("Mailpit did not accept the message. Check that it is running: " + e.getClass().getSimpleName(), e);
        }
    }

    /**
     * Describes the sender for the startup log.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "Mailpit inbox at " + apiUrl + " (nothing is delivered)";
    }
}