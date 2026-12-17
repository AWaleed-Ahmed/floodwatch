/*
 * File:    ResendEmailSender.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Sends emails through the Resend HTTP API.
 */


package com.floodwatch.integration;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;


/**
 * Sends each email with one POST to the Resend API. The API key goes only in the Authorization header and is never
 * logged. The message carries List-Unsubscribe headers so mail apps can offer one-click unsubscribe.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class ResendEmailSender implements EmailSender {


    private final RestClient http;
    private final String apiUrl;
    private final String apiKey;
    private final String from;

    /**
     * Creates the sender. Punctuation is dropped from the sender name so it is always a valid address header.
     *
     * @param http        shared HTTP client with timeouts
     * @param apiUrl      Resend send endpoint
     * @param apiKey      Resend API key
     * @param fromAddress sender address on a domain verified in Resend
     * @param fromName    sender name
     */


    public ResendEmailSender
    (
        RestClient http,
        String apiUrl, String apiKey, String fromAddress, String fromName
    ) {
        this.http = http;
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
        String name = fromName == null ? "" : fromName.replaceAll("[^\\p{L}\\p{N} -]", "").trim();
        this.from = name.isEmpty() ? fromAddress : name + " <" + fromAddress + ">";
    }

    /**
     * Sends one email through Resend.
     *
     * @param message the email to send
     * @throws EmailDeliveryException when Resend refuses the email or cannot be reached
     */


    @Override
    public void send
    (
        EmailMessage message
    ) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("from", from);
        body.put("to", List.of(message.to()));
        body.put("subject", message.subject());
        body.put("text", message.text());
        body.put("html", message.html());
        body.put("headers", Map.of(
                "List-Unsubscribe", "<" + message.unsubscribeUrl() + ">",
                "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));
        try
        {
            http.post()
                    .uri(apiUrl)
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        }
        catch (RestClientResponseException e)
        {
            throw new EmailDeliveryException(reasonFor(e.getStatusCode().value()), e);
        }
        catch (RestClientException e)
        {
            throw new EmailDeliveryException("Resend could not be reached: " + e.getClass().getSimpleName(), e);
        }
    }

    /**
     * Explains a refusal without repeating the response body, which can hold email addresses.
     *
     * @param status HTTP status code Resend answered with
     * @return short reason
     */


    private static String reasonFor
    (
        int status
    ) {
        String reason = "Resend did not accept the message (HTTP " + status + ").";
        if (status == 401 || status == 403)
        {
            return reason + " Check EMAIL_API_KEY and that the EMAIL_FROM domain is verified in Resend.";
        }
        if (status == 429)
        {
            return reason + " The sending limit was reached.";
        }
        return reason;
    }

    /**
     * Describes the sender for the startup log, without the key.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "Resend HTTP API at " + apiUrl;
    }
}