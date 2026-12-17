/*
 * File:    AlertEmailComposer.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Writes the subject and body of a flood alert email, with the disclaimer and unsubscribe link.
 */


package com.floodwatch.service.alerts;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailMessage;
import com.floodwatch.model.Alert;
import com.floodwatch.model.Area;
import com.floodwatch.model.RiskAssessment;
import com.floodwatch.model.RiskLevel;
import com.floodwatch.model.UserAccount;
import com.floodwatch.security.UnsubscribeTokens;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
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
    private static final DateTimeFormatter DAY_FORMAT = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ENGLISH);
    private static final String DEMO_WEEK_FOOTER = "You get this demo because email alerts are on for your FloodWatch account.";
    private static final String CELL = "<td style=\"padding:8px;border-top:1px solid #d5dde1;vertical-align:top\">";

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
     * Writes the demo email that lists the modelled flood risk for each day of the coming week.
     *
     * @param area      the area the warning is about
     * @param week      one assessment per day, first day first
     * @param recipient account that receives the email
     * @return the email, ready to send
     */


    public EmailMessage composeDemoWeek
    (
        Area area,
        List<RiskAssessment> week,
        UserAccount recipient
    ) {
        String token = URLEncoder.encode(tokens.tokenFor(recipient.id()), StandardCharsets.UTF_8);
        String pageLink = baseUrl + "/unsubscribe?token=" + token;
        String oneClickLink = baseUrl + "/api/email/unsubscribe?token=" + token;
        String period = periodOf(week);
        String title = "FloodWatch 7-day flood warning for " + area.name();

        StringBuilder text = new StringBuilder(DEMO_NOTICE).append("\n\n")
                .append(title).append('\n').append(period).append(" (Pakistan time)\n\n");
        StringBuilder rows = new StringBuilder();
        for (RiskAssessment day : week)
        {
            String date = DAY_FORMAT.format(day.date());
            String level = day.level() == null ? "NOT AVAILABLE" : day.level().name();
            String advice = adviceFor(day.level());
            text.append(date).append(": ").append(level).append('\n')
                    .append("Area: ").append(area.name()).append('\n')
                    .append("Reason: ").append(day.reason()).append('\n')
                    .append("Advice: ").append(advice).append("\n\n");
            rows.append("<tr>").append(CELL).append(escape(date)).append("</td>")
                    .append(CELL).append("<strong>").append(escape(level)).append("</strong></td>")
                    .append(CELL).append(escape(area.name())).append("</td>")
                    .append(CELL).append(escape(day.reason())).append("<br><strong>Advice:</strong> ").append(escape(advice)).append("</td></tr>");
        }
        text.append(DISCLAIMER).append("\n\n").append(DEMO_WEEK_FOOTER).append("\nStop these emails: ").append(pageLink).append('\n');

        String html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b2a33\">"
                + "<p style=\"background:#fff4d6;padding:8px 12px;border-radius:6px\"><strong>" + escape(DEMO_NOTICE) + "</strong></p>"
                + "<h2 style=\"margin:0 0 12px\">" + escape(title) + "</h2>"
                + "<p>" + escape(period) + " (Pakistan time)</p>"
                + "<table style=\"border-collapse:collapse;width:100%;font-size:14px;text-align:left\">"
                + "<tr><th style=\"padding:8px\">Date</th><th style=\"padding:8px\">Risk</th><th style=\"padding:8px\">Area</th><th style=\"padding:8px\">Details</th></tr>"
                + rows + "</table>"
                + "<p style=\"font-size:13px;color:#53636c\">" + escape(DISCLAIMER) + "</p>"
                + "<p style=\"font-size:13px;color:#53636c\">" + escape(DEMO_WEEK_FOOTER)
                + " <a href=\"" + escape(pageLink) + "\">Stop these emails</a>.</p></div>";

        return new EmailMessage(recipient.email(), recipient.displayName(), demoWeekSubject(area, week), text.toString(), html, oneClickLink);
    }

    /**
     * Writes the subject of the 7-day demo email.
     *
     * @param area the area the warning is about
     * @param week one assessment per day, first day first
     * @return subject line marked DEMO
     */


    public String demoWeekSubject
    (
        Area area,
        List<RiskAssessment> week
    ) {
        return "[DEMO] FloodWatch 7-day flood warning for " + area.name() + ": " + periodOf(week);
    }

    /**
     * Writes the first and last day of the week.
     *
     * @param week one assessment per day, first day first
     * @return readable date range
     */


    private static String periodOf
    (
        List<RiskAssessment> week
    ) {
        return DAY_FORMAT.format(week.get(0).date()) + " to " + DAY_FORMAT.format(week.get(week.size() - 1).date());
    }

    /**
     * Gives short safety advice for a risk level.
     *
     * @param level the day's risk level, or null when it is unknown
     * @return one or two sentences of advice
     */


    private static String adviceFor
    (
        RiskLevel level
    ) {
        if (level == null)
        {
            return "No reliable forecast for this day. Check the official PMD bulletins.";
        }
        return switch (level)
        {
            case HIGH -> "Move to higher ground promptly and follow evacuation instructions from local authorities.";
            case MEDIUM -> "Stay away from rivers and nullahs, and prepare an emergency bag.";
            case LOW -> "No special action needed. Keep checking official forecasts.";
        };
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