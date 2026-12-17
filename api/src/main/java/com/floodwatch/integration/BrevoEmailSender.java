/*
 * File:    BrevoEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Sends emails through the Brevo transactional email HTTP API.
 */


package com.floodwatch.integration;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;


/**
 * Sends each email with one POST to the Brevo API. Render's free plan blocks SMTP ports, so an HTTP API is used
 * instead of SMTP. The API key goes only in the api-key header and is never logged. A message with an
 * unsubscribe address carries List-Unsubscribe headers so mail apps can offer one-click unsubscribe.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class BrevoEmailSender implements EmailSender {


    private final RestClient http;
    private final String apiUrl;
    private final String apiKey;
    private final String fromAddress;
    private final String fromName;

    /**
     * Creates the sender.
     *
     * @param http        shared HTTP client with timeouts
     * @param apiUrl      Brevo send endpoint
     * @param apiKey      Brevo API key
     * @param fromAddress verified sender address
     * @param fromName    sender name
     */


    public BrevoEmailSender
    (
        RestClient http,
        String apiUrl, String apiKey, String fromAddress, String fromName
    ) {
        this.http = http;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
    }

    /**
     * Sends one email through Brevo.
     *
     * @param message the email to send
     * @throws EmailDeliveryException when Brevo refuses the email or cannot be reached
     */


    @Override
    public void send
    (
        EmailMessage message
    ) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sender", Map.of("name", fromName, "email", fromAddress));
        body.put("to", List.of(Map.of("email", message.to(), "name", message.toName())));
        body.put("subject", message.subject());
        body.put("textContent", message.text());
        body.put("htmlContent", message.html());
        if (message.unsubscribeUrl() != null)
        {
            body.put("headers", Map.of(
                    "List-Unsubscribe", "<" + message.unsubscribeUrl() + ">",
                    "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));
        }
        try
        {
            http.post()
                    .uri(apiUrl)
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        }
        catch (RestClientException e)
        {
            throw new EmailDeliveryException("The email API did not accept the message: " + e.getClass().getSimpleName(), e);
        }
    }

    /**
     * Describes the sender for the startup log, without the key.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "Brevo HTTP API at " + apiUrl;
    }
}