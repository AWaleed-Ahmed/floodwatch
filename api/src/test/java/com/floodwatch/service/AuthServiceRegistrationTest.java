/*
 * File:    AuthServiceRegistrationTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Checks that sign-up requires the current terms and a valid area, and follows that area.
 */


package com.floodwatch.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.floodwatch.config.AppProperties;
import com.floodwatch.controller.AuthResponse;
import com.floodwatch.controller.RegisterRequest;
import com.floodwatch.model.Area;
import com.floodwatch.model.RiskLevel;
import com.floodwatch.model.Subscription;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.InMemoryTableStorage;
import com.floodwatch.repository.SubscriptionRepository;
import com.floodwatch.repository.TeamRepository;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.security.JavaTokenService;
import com.floodwatch.service.alerts.SubscriptionService;
import com.floodwatch.support.MutableClock;
import com.floodwatch.support.TestProperties;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;


/**
 * Unit tests for resident registration with Terms of Service acceptance and a sign-up area, without Spring.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class AuthServiceRegistrationTest {


    private static final Instant NOW = Instant.parse("2026-12-09T06:00:00Z");
    private static final String SECTOR = "g-9";

    private UserRepository users;
    private SubscriptionRepository subscriptions;
    private AuthService auth;

    /**
     * Creates fresh in-memory storage with one Islamabad sector and one experimental area in another city.
     */


    @BeforeEach
    void setUp() {
        InMemoryTableStorage storage = new InMemoryTableStorage();
        AreaRepository areas = new AreaRepository(storage);
        areas.save(new Area(SECTOR, "G-9", 33.69, 73.03, "Nullah Lai"));
        areas.save(new Area("peshawar-town-1", "Town I", 34.0, 71.5, "Unverified nearby river", "Peshawar", true));
        users = new UserRepository(storage);
        subscriptions = new SubscriptionRepository(storage);
        MutableClock clock = new MutableClock(NOW);
        AppProperties props = TestProperties.email(false);
        SubscriptionService subscriptionService = new SubscriptionService(subscriptions, areas, props, clock);
        JavaTokenService tokens = new JavaTokenService(props, JsonMapper.builder().build(), clock);
        auth = new AuthService(users, new TeamRepository(storage), subscriptionService, tokens, clock);
    }

    /**
     * Signing up without accepting the terms is refused and stores nothing, even when every other field is valid.
     */


    @Test
    void registrationWithoutTermsIsRefused() {
        assertThatThrownBy(() -> auth.registerResident(request("ali@example.com", SECTOR, TermsOfService.CURRENT_VERSION, null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Terms of Service");
        assertThatThrownBy(() -> auth.registerResident(request("ali@example.com", SECTOR, TermsOfService.CURRENT_VERSION, false)))
                .isInstanceOf(BadRequestException.class);
        assertThat(users.findAll()).isEmpty();
        assertThat(subscriptions.findAll()).isEmpty();
    }

    /**
     * A sign-up that shows an older terms version is refused, so acceptance always refers to the current text.
     */


    @Test
    void outdatedTermsVersionIsRefused() {
        assertThatThrownBy(() -> auth.registerResident(request("ali@example.com", SECTOR, "2020-01-01", true)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("changed");
        assertThat(users.findAll()).isEmpty();
    }

    /**
     * A valid sign-up records the terms version and time, leaves alert emails off until explicitly enabled, and follows the sign-up area
     * with the default MEDIUM minimum level.
     */


    @Test
    void registrationWithTermsAndAreaCreatesTheSubscription() {
        AuthResponse response = auth.registerResident(request("Ali@Example.com", SECTOR, TermsOfService.CURRENT_VERSION, true));

        List<UserAccount> stored = users.findAll();
        assertThat(stored).hasSize(1);
        UserAccount account = stored.get(0);
        assertThat(account.email()).isEqualTo("ali@example.com");
        assertThat(account.termsVersion()).isEqualTo(TermsOfService.CURRENT_VERSION);
        assertThat(account.termsAcceptedAt()).isEqualTo(NOW);
        assertThat(account.emailAlerts()).isFalse();
        assertThat(account.wantsEmailAlerts()).isFalse();
        assertThat(response.user().id()).isEqualTo(account.id());

        List<Subscription> follows = subscriptions.findAll();
        assertThat(follows).hasSize(1);
        assertThat(follows.get(0).userId()).isEqualTo(account.id());
        assertThat(follows.get(0).areaId()).isEqualTo(SECTOR);
        assertThat(follows.get(0).minLevel()).isEqualTo(RiskLevel.MEDIUM);
    }

    /**
     * Any known area (including areas in other cities) can be chosen at sign-up, while unknown areas are
     * refused with a clear message before any account is stored.
     */


    @Test
    void anyKnownAreaRegistersWhileUnknownAreaIsRefusedWithoutStoringAnAccount() {
        AuthResponse response = auth.registerResident(request("ali@example.com", "peshawar-town-1", TermsOfService.CURRENT_VERSION, true));
        assertThat(response.user().id()).isNotBlank();
        assertThat(subscriptions.findAll()).extracting(subscription -> subscription.areaId()).containsExactly("peshawar-town-1");

        assertThatThrownBy(() -> auth.registerResident(request("bilal@example.com", "no-such-area", TermsOfService.CURRENT_VERSION, true)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("valid area");
        assertThat(users.findAll()).hasSize(1);
        assertThat(subscriptions.findAll()).hasSize(1);
    }

    /**
     * Builds a registration request with a valid password and name.
     *
     * @param email        email address
     * @param areaId       chosen area
     * @param termsVersion terms version shown on the form
     * @param acceptTerms  whether the terms were accepted, or null when missing
     * @return the request
     */


    private static RegisterRequest request
    (
        String email, String areaId, String termsVersion,
        Boolean acceptTerms
    ) {
        return new RegisterRequest(email, "password123", "Ali Khan", areaId, termsVersion, acceptTerms);
    }
}