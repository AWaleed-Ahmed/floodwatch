/*
 * File:    EmailConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Chooses the email sender: the Resend, Brevo or Mailpit HTTP API when configured, otherwise the logging fallback.
 */


package com.floodwatch.config;

import com.floodwatch.integration.BrevoEmailSender;
import com.floodwatch.integration.EmailSender;
import com.floodwatch.integration.LoggingEmailSender;
import com.floodwatch.integration.MailpitEmailSender;
import com.floodwatch.integration.ResendEmailSender;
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
    private static final String RESEND_URL = "https://api.resend.com/";
    private static final String MAILPIT_PATH = "/api/v1/send";

    /**
     * Builds the email sender from the settings.
     *
     * @param props application settings
     * @param http  shared HTTP client with timeouts
     * @return the Resend, Brevo or Mailpit sender when configured, chosen by EMAIL_API_URL, otherwise the logging sender
     */


    @Bean
    public EmailSender emailSender
    (
        AppProperties props,
        RestClient http
    ) {
        AppProperties.Email settings = props.email();
        EmailSender sender = new LoggingEmailSender();
        if (settings != null && settings.configured())
        {
            String url = settings.apiUrl().trim();
            String key = settings.apiKey().trim();
            String from = settings.from().trim();
            if (url.endsWith(MAILPIT_PATH))
            {
                sender = new MailpitEmailSender(http, url, from, settings.fromName());
            }
            else if (url.startsWith(RESEND_URL))
            {
                sender = new ResendEmailSender(http, url, key, from, settings.fromName());
            }
            else
            {
                sender = new BrevoEmailSender(http, url, key, from, settings.fromName());
            }
        }
        LOG.info("FloodWatch alert email: {}", sender.describe());
        return sender;
    }
}