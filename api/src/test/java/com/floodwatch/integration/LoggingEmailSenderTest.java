/*
 * File:    LoggingEmailSenderTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Ensures log-only alert delivery omits all message and recipient data.
 */


package com.floodwatch.integration;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;


/**
 * Tests the privacy boundary of the log-only delivery strategy.
 *
 * @author Muhammad Rehan Haider
 */


@ExtendWith(OutputCaptureExtension.class)
class LoggingEmailSenderTest {


    /**
     * The log provides a diagnostic without exposing email content or the unsubscribe link.
     *
     * @param output captured application logs
     */


    @Test
    void logsSuppressionWithoutMessageData
    (
        CapturedOutput output
    ) {
        EmailMessage message = new EmailMessage("private@example.test", "Private Recipient",
                "Private Subject", "Private text body", "<p>Private HTML body</p>",
                "https://example.test/unsubscribe?token=private-token");

        new LoggingEmailSender().send(message);

        assertThat(output).contains("Email not sent")
                .doesNotContain(message.to(), message.toName(), message.subject(), message.text(),
                        message.html(), message.unsubscribeUrl(), "private-token");
    }
}