/*
 * File:    EmailAlertListenerTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Checks who receives alert emails, what they say, the demo switch, unsubscribe and failure isolation.
 */


package com.floodwatch.service.alerts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailMessage;
import com.floodwatch.model.Alert;
import com.floodwatch.model.Area;
import com.floodwatch.model.Role;
import com.floodwatch.model.RiskLevel;
import com.floodwatch.model.Subscription;
import com.floodwatch.model.User;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.AlertRepository;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.InMemoryTableStorage;
import com.floodwatch.repository.SubscriptionRepository;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.security.UnsubscribeTokens;
import com.floodwatch.service.BadRequestException;
import com.floodwatch.service.EmailPreferenceService;
import com.floodwatch.support.FakeEmailSender;
import com.floodwatch.support.MutableClock;
import com.floodwatch.support.TestProperties;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;


/**
 * Unit tests for EmailAlertListener and one-click unsubscribe, using in-memory storage and a fake email sender.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class EmailAlertListenerTest {


    private static final Instant NOW = Instant.parse("2026-12-09T06:00:00Z");
    private static final String G9 = "g-9";
    private static final String F7 = "f-7";

    private InMemoryTableStorage storage;
    private UserRepository users;
    private SubscriptionRepository subscriptions;
    private AreaRepository areas;
    private FakeEmailSender sender;
    private MutableClock clock;

    /**
     * Creates storage with two Islamabad sectors and a fresh fake sender.
     */


    @BeforeEach
    void setUp() {
        storage = new InMemoryTableStorage();
        users = new UserRepository(storage);
        subscriptions = new SubscriptionRepository(storage);
        areas = new AreaRepository(storage);
        areas.save(new Area(G9, "G-9", 33.69, 73.03, "Nullah Lai"));
        areas.save(new Area(F7, "F-7", 33.72, 73.05, "Nullah Lai"));
        sender = new FakeEmailSender();
        clock = new MutableClock(NOW);
    }

    /**
     * Only residents who follow the alert's area with a minimum level at or below the alert's level, and who have
     * email alerts on, get an email.
     */


    @Test
    void emailsOnlyMatchingSubscribers() {
        resident("ali", true, G9, RiskLevel.MEDIUM);
        resident("bilal", true, G9, RiskLevel.HIGH);
        resident("sara", true, F7, RiskLevel.LOW);
        resident("zara", false, G9, RiskLevel.LOW);
        EmailAlertListener listener = listener(false);

        listener.onAlert(alert("a1", RiskLevel.MEDIUM, false));
        assertThat(sender.recipients()).containsExactly("ali@example.com");

        listener.onAlert(alert("a2", RiskLevel.HIGH, false));
        assertThat(sender.recipients()).containsExactly("ali@example.com", "ali@example.com", "bilal@example.com");
    }

    /**
     * The email names the area, level and reason, carries the educational disclaimer and two unsubscribe links,
     * and escapes the area name in the HTML body.
     */


    @Test
    void emailHasAreaLevelReasonDisclaimerAndUnsubscribeLink() {
        resident("ali", true, G9, RiskLevel.LOW);
        listener(false).onAlert(alert("a1", RiskLevel.HIGH, false));

        EmailMessage email = sender.sent().get(0);
        assertThat(email.subject()).isEqualTo("FloodWatch alert: HIGH flood risk in G-9");
        assertThat(email.text()).contains("Area: G-9", "Level: HIGH", "Reason: River flow is 2.4x the typical monsoon level.")
                .contains(AlertEmailComposer.DISCLAIMER)
                .contains("https://floodwatch.test/unsubscribe?token=");
        assertThat(email.html()).contains("not an official warning service", "Stop these emails");
        assertThat(email.unsubscribeUrl()).startsWith("https://floodwatch.test/api/email/unsubscribe?token=");
    }

    /**
     * A subscriber whose email fails does not stop the others, and the alert is still saved to the inbox when the
     * email listener runs through the alert subject.
     */


    @Test
    void senderFailureIsIsolated() {
        resident("ali", true, G9, RiskLevel.LOW);
        resident("bilal", true, G9, RiskLevel.LOW);
        resident("sara", true, G9, RiskLevel.LOW);
        sender.failFor("bilal@example.com");
        AlertRepository inbox = new AlertRepository(storage);
        AlertService subject = new AlertService(List.of(new SubscriberInboxListener(inbox), listener(false)));

        subject.raise(alert("a1", RiskLevel.HIGH, false));

        assertThat(sender.recipients()).containsExactlyInAnyOrder("ali@example.com", "sara@example.com");
        assertThat(inbox.findById("a1")).isPresent();
    }

    /**
     * Two subscription rows for the same person and area still send that person a single email.
     */


    @Test
    void onePersonGetsOneEmailPerAlert() {
        UserAccount ali = resident("ali", true, G9, RiskLevel.LOW);
        subscriptions.save(new Subscription("duplicate", ali.id(), G9, RiskLevel.MEDIUM, NOW));
        listener(false).onAlert(alert("a1", RiskLevel.HIGH, false));
        assertThat(sender.recipients()).containsExactly("ali@example.com");
    }

    /**
     * Demo alerts are not emailed by default; with EMAIL_SEND_DEMO on they are, marked DEMO.
     */


    @Test
    void demoAlertsAreEmailedOnlyWhenEnabledAndMarkedDemo() {
        resident("ali", true, G9, RiskLevel.LOW);
        listener(false).onAlert(alert("d1", RiskLevel.HIGH, true));
        assertThat(sender.sent()).isEmpty();

        listener(true).onAlert(alert("d2", RiskLevel.HIGH, true));
        assertThat(sender.sent()).hasSize(1);
        assertThat(sender.sent().get(0).subject()).startsWith("[DEMO] ");
        assertThat(sender.sent().get(0).text()).startsWith(AlertEmailComposer.DEMO_NOTICE);
    }

    /**
     * The token in an email's unsubscribe link turns emails off for that person only; a tampered token is refused.
     * Turning emails back on from the Alerts page works again.
     */


    @Test
    void unsubscribeLinkStopsEmailsForThatPersonOnly() {
        UserAccount ali = resident("ali", true, G9, RiskLevel.LOW);
        resident("bilal", true, G9, RiskLevel.LOW);
        EmailAlertListener listener = listener(false);
        listener.onAlert(alert("a1", RiskLevel.HIGH, false));
        EmailMessage aliEmail = sender.sent().stream().filter(m -> m.to().equals("ali@example.com")).findFirst().orElseThrow();
        String token = URLDecoder.decode(aliEmail.unsubscribeUrl().substring(aliEmail.unsubscribeUrl().indexOf("token=") + 6), StandardCharsets.UTF_8);
        EmailPreferenceService preferences = new EmailPreferenceService(users, tokens(), clock);

        assertThatThrownBy(() -> preferences.unsubscribe(token.substring(0, token.length() - 2) + "xx"))
                .isInstanceOf(BadRequestException.class);
        preferences.unsubscribe(token);
        preferences.unsubscribe(token);
        assertThat(users.findById(ali.id()).orElseThrow().emailAlerts()).isFalse();

        listener.onAlert(alert("a2", RiskLevel.HIGH, false));
        assertThat(sender.recipients()).containsExactlyInAnyOrder("ali@example.com", "bilal@example.com", "bilal@example.com");

        User aliUser = ali.toUser();
        assertThat(preferences.get(aliUser).enabled()).isFalse();
        assertThat(preferences.set(aliUser, true).enabled()).isTrue();
        listener.onAlert(alert("a3", RiskLevel.HIGH, false));
        assertThat(sender.recipients()).filteredOn("ali@example.com"::equals).hasSize(2);
    }

    /**
     * Stores a resident who accepted the terms and follows one area.
     *
     * @param name        username, also used for the address
     * @param emailAlerts whether alert emails are on
     * @param areaId      followed area
     * @param minLevel    lowest level that alerts the resident
     * @return the stored account
     */


    private UserAccount resident
    (
        String name,
        boolean emailAlerts,
        String areaId,
        RiskLevel minLevel
    ) {
        UserAccount account = new UserAccount("user-" + name, name + "@example.com", name, "hash", name.toUpperCase(),
                Role.RESIDENT, null, NOW, "2026-12-09", NOW, emailAlerts);
        users.save(account);
        subscriptions.save(new Subscription("sub-" + name, account.id(), areaId, minLevel, NOW));
        return account;
    }

    /**
     * Builds the listener under test.
     *
     * @param sendDemo true to email demo alerts
     * @return the listener
     */


    private EmailAlertListener listener
    (
        boolean sendDemo
    ) {
        AppProperties props = TestProperties.email(sendDemo);
        SubscriptionService subscriptionService = new SubscriptionService(subscriptions, areas, props, clock);
        AlertEmailComposer composer = new AlertEmailComposer(tokens(), props);
        return new EmailAlertListener(subscriptionService, users, areas, sender, composer, props);
    }

    /**
     * Builds the unsubscribe token signer with the test secret.
     *
     * @return token signer
     */


    private static UnsubscribeTokens tokens() {
        return new UnsubscribeTokens(TestProperties.email(false));
    }

    /**
     * Builds an alert for G-9.
     *
     * @param id    alert id
     * @param level alert level
     * @param demo  whether it is a demo alert
     * @return the alert
     */


    private static Alert alert
    (
        String id,
        RiskLevel level,
        boolean demo
    ) {
        return new Alert(id, G9, level, "Move valuables to a higher floor.", "River flow is 2.4x the typical monsoon level.", NOW, demo);
    }
}