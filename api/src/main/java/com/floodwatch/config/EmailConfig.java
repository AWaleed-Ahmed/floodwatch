/*
 * File:    EmailConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Chooses the email sender: the Brevo HTTP API when configured, otherwise the logging fallback.
 */


package com.floodwatch.config;

import com.floodwatch.integration.BrevoEmailSender;
import com.floodwatch.integration.EmailSender;
import com.floodwatch.integration.LoggingEmailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;


/**
 * Creates the EmailSender bean. Real emails go out only when EMAIL_API_KEY and EMAIL_FROM are both set,
 * so local runs and CI never need a key and never send mail.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Configuration
public class EmailConfig {


    private static final Logger LOG = LoggerFactory.getLogger(EmailConfig.class);

    /**
     * Builds the email sender from the settings.
     *
     * @param props application settings
     * @param http  shared HTTP client with timeouts
     * @return the Brevo sender when configured, otherwise the logging sender
     */


    @Bean
    public EmailSender emailSender
    (
        AppProperties props,
        RestClient http
    ) {
        AppProperties.Email settings = props.email();
        EmailSender sender = settings != null && settings.configured()
                ? new BrevoEmailSender(http, settings.apiUrl(), settings.apiKey().trim(), settings.from().trim(), settings.fromName())
                : new LoggingEmailSender();
        LOG.info("FloodWatch alert email: {}", sender.describe());
        return sender;
    }
}