/*
 * File:    AlertEmailComposer.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Writes the subject and body of a flood alert email, with the disclaimer and unsubscribe link.
 */


package com.floodwatch.service.alerts;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailMessage;
import com.floodwatch.model.Alert;
import com.floodwatch.model.UserAccount;
import com.floodwatch.security.UnsubscribeTokens;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.springframework.stereotype.Component;


/**
 * Builds one alert email for one resident. Every email names the area, level and reason, says plainly that
 * FloodWatch is an educational prototype and not an official warning service, and links to a signed one-click
 * unsubscribe address. Demo alerts are marked DEMO in the subject and the first line.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
public class AlertEmailComposer {


    static final String DISCLAIMER = "Educational prototype only. FloodWatch is a university student project, not an official warning service. "
            + "For official flood warnings follow the Pakistan Meteorological Department (PMD) and NDMA, and call Rescue 1122 in an emergency.";
    static final String DEMO_NOTICE = "DEMO ALERT: an administrator sent this test message. It is not a real flood warning.";
    private static final String DEFAULT_BASE_URL = "http://localhost:5173";
    private static final ZoneId PAKISTAN = ZoneId.of("Asia/Karachi");
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.ENGLISH);

    private final UnsubscribeTokens tokens;
    private final String baseUrl;

    /**
     * Creates the composer.
     *
     * @param tokens unsubscribe link signer
     * @param props  application settings holding the public website address
     */


    public AlertEmailComposer
    (
        UnsubscribeTokens tokens,
        AppProperties props
    ) {
        this.tokens = tokens;
        String configured = props.email() == null ? null : props.email().publicBaseUrl();
        String base = configured == null || configured.isBlank() ? DEFAULT_BASE_URL : configured.trim();
        this.baseUrl = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    }

    /**
     * Writes the alert email for one resident.
     *
     * @param alert     the alert that was raised
     * @param areaName  readable name of the alert's area
     * @param recipient account that receives the email
     * @return the email, ready to send
     */


    public EmailMessage compose
    (
        Alert alert,
        String areaName,
        UserAccount recipient
    ) {
        String token = URLEncoder.encode(tokens.tokenFor(recipient.id()), StandardCharsets.UTF_8);
        String pageLink = baseUrl + "/unsubscribe?token=" + token;
        String oneClickLink = baseUrl + "/api/email/unsubscribe?token=" + token;
        String level = alert.level().name();
        String when = TIME_FORMAT.format(alert.createdAt().atZone(PAKISTAN)) + " (Pakistan time)";
        String subject = (alert.demo() ? "[DEMO] " : "") + "FloodWatch alert: " + level + " flood risk in " + areaName;

        StringBuilder text = new StringBuilder();
        if (alert.demo())
        {
            text.append(DEMO_NOTICE).append("\n\n");
        }
        text.append("FloodWatch flood alert for ").append(areaName).append("\n\n")
                .append("Area: ").append(areaName).append('\n')
                .append("Level: ").append(level).append('\n')
                .append("Reason: ").append(alert.reason()).append('\n')
                .append("Raised: ").append(when).append("\n\n")
                .append(alert.message()).append("\n\n")
                .append(DISCLAIMER).append("\n\n")
                .append("You get this email because you signed up for FloodWatch alerts for this area with this address.\n")
                .append("Stop these emails: ").append(pageLink).append('\n');

        StringBuilder html = new StringBuilder("<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2a33\">");
        if (alert.demo())
        {
            html.append("<p style=\"background:#fff4d6;padding:8px 12px;border-radius:6px\"><strong>").append(escape(DEMO_NOTICE)).append("</strong></p>");
        }
        html.append("<h2 style=\"margin:0 0 12px\">FloodWatch flood alert for ").append(escape(areaName)).append("</h2>")
                .append("<p><strong>Area:</strong> ").append(escape(areaName)).append("<br>")
                .append("<strong>Level:</strong> ").append(escape(level)).append("<br>")
                .append("<strong>Reason:</strong> ").append(escape(alert.reason())).append("<br>")
                .append("<strong>Raised:</strong> ").append(escape(when)).append("</p>")
                .append("<p>").append(escape(alert.message())).append("</p>")
                .append("<p style=\"font-size:13px;color:#53636c\">").append(escape(DISCLAIMER)).append("</p>")
                .append("<p style=\"font-size:13px;color:#53636c\">You get this email because you signed up for FloodWatch alerts for this area with this address. ")
                .append("<a href=\"").append(escape(pageLink)).append("\">Stop these emails</a>.</p></div>");

        return new EmailMessage(recipient.email(), recipient.displayName(), subject, text.toString(), html.toString(), oneClickLink);
    }

    /**
     * Escapes text for safe use inside HTML.
     *
     * @param value raw text, possibly null
     * @return escaped text
     */


    static String escape
    (
        String value
    ) {
        if (value == null)
        {
            return "";
        }
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
}