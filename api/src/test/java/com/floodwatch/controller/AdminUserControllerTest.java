/*
 * File:    AdminUserControllerTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: HTTP tests for listing and deleting administrator, coordinator and responder accounts.
 */


package com.floodwatch.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.floodwatch.model.RiskLevel;
import com.floodwatch.model.Role;
import com.floodwatch.model.Subscription;
import com.floodwatch.model.Team;
import com.floodwatch.model.User;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.SubscriptionRepository;
import com.floodwatch.repository.TeamRepository;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.service.AuthService;
import com.floodwatch.service.ConflictException;
import com.floodwatch.support.TestLogins;
import com.floodwatch.support.TestStorageConfig;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;


/**
 * Calls the admin user endpoints through MockMvc against the in-memory test storage.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestStorageConfig.class)
class AdminUserControllerTest {


    private static final String ADMIN_USERS = "/api/admin/users";
    private static final Instant SEED_TIME = Instant.parse("2026-09-01T06:00:00Z");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private TeamRepository teams;

    @Autowired
    private SubscriptionRepository subscriptions;

    @Autowired
    private AuthService auth;

    private List<UserAccount> snapshotUsers;
    private List<Subscription> snapshotSubscriptions;

    /**
     * Captures existing users and subscriptions before each test.
     */


    @BeforeEach
    void captureState() {
        snapshotUsers = List.copyOf(users.findAll());
        snapshotSubscriptions = List.copyOf(subscriptions.findAll());
    }

    /**
     * Restores users and subscriptions so later tests keep a clean seeded store.
     */


    @AfterEach
    void restoreState() {
        for (UserAccount current : List.copyOf(users.findAll()))
        {
            users.delete(current.id());
        }
        for (UserAccount saved : snapshotUsers)
        {
            users.save(saved);
        }
        for (Subscription current : List.copyOf(subscriptions.findAll()))
        {
            subscriptions.delete(current.id());
        }
        for (Subscription saved : snapshotSubscriptions)
        {
            subscriptions.save(saved);
        }
    }

    /**
     * Listing staff returns administrators, coordinators and responders while hiding residents and password hashes.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void adminListsAdminsCoordinatorsAndRespondersWithoutResidentsOrHashes() throws Exception {
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");

        mvc.perform(get(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem("user-admin1")))
                .andExpect(jsonPath("$[*].id", hasItem("user-coordinator1")))
                .andExpect(jsonPath("$[*].id", hasItem("user-responder1")))
                .andExpect(jsonPath("$[*].id", not(hasItem("user-resident1"))))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist());
    }

    /**
     * Non-admin roles and unauthenticated callers are rejected from listing or deleting staff accounts.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void nonAdminsAndGuestsAreRejectedFromListingOrDeletingStaff() throws Exception {
        String[] forbiddenUsers = {"resident1", "responder1", "coordinator1"};
        for (String account : forbiddenUsers)
        {
            String token = TestLogins.tokenFor(mvc, account, account + "-demo");
            mvc.perform(get(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
            mvc.perform(delete(ADMIN_USERS + "/user-responder1").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
        }

        mvc.perform(get(ADMIN_USERS)).andExpect(status().isUnauthorized());
        mvc.perform(delete(ADMIN_USERS + "/user-responder1")).andExpect(status().isUnauthorized());
    }

    /**
     * An administrator can delete another administrator, a coordinator, or a responder, and cleanup removes
     * their subscriptions.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void adminCanDeleteAnotherAdminCoordinatorAndResponder() throws Exception {
        users.save(new UserAccount(
                "user-admin2", "admin2@example.com", "admin2", "hash",
                "Admin Two", Role.ADMIN, null, SEED_TIME, null, null, false));
        subscriptions.save(new Subscription("sub-coord-1", "user-coordinator1", "g-9", RiskLevel.MEDIUM, SEED_TIME));
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");

        mvc.perform(delete(ADMIN_USERS + "/user-admin2").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());
        mvc.perform(delete(ADMIN_USERS + "/user-coordinator1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());
        mvc.perform(delete(ADMIN_USERS + "/user-responder1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        assertThat(subscriptions.findAll().stream().anyMatch(s -> s.userId().equals("user-coordinator1"))).isFalse();

        mvc.perform(get(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem("user-admin1")))
                .andExpect(jsonPath("$[*].id", not(hasItem("user-admin2"))))
                .andExpect(jsonPath("$[*].id", not(hasItem("user-coordinator1"))))
                .andExpect(jsonPath("$[*].id", not(hasItem("user-responder1"))));
    }

    /**
     * Deleting oneself, a resident account, or an unknown id is refused cleanly.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void selfDeletionResidentDeletionAndUnknownIdsAreRefused() throws Exception {
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");

        mvc.perform(delete(ADMIN_USERS + "/user-admin1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict());

        mvc.perform(delete(ADMIN_USERS + "/user-resident1").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        mvc.perform(delete(ADMIN_USERS + "/user-missing").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    /**
     * An administrator cannot delete the final remaining administrator account even on behalf of another actor.
     */


    @Test
    void deletingLastRemainingAdminIsRefused() {
        User otherActor = new User("user-external-admin", "ext", "External Admin", Role.ADMIN, null);
        assertThatThrownBy(() -> auth.deleteStaff("user-admin1", otherActor))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("last administrator");
    }

    /**
     * A responder can be created inside a team; an unknown team, or a team for a coordinator, is refused.
     *
     * @throws Exception when a request cannot be performed
     */


    @Test
    void responderAccountsCanBelongToATeam() throws Exception {
        teams.save(new Team("team-02", "Rescue Team Charsadda", 10));
        String admin = "Bearer " + TestLogins.tokenFor(mvc, "admin1", "admin1-demo");
        String body = "{\"email\":\"team.member@example.com\",\"password\":\"member-password-1\","
                + "\"displayName\":\"Team Member\",\"role\":\"RESPONDER\",\"teamId\":\"team-02\"}";
        mvc.perform(post(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content(body.replace("team-02", "team-99")))
                .andExpect(status().isBadRequest());
        mvc.perform(post(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content(body.replace("RESPONDER", "COORDINATOR")))
                .andExpect(status().isBadRequest());
        mvc.perform(post(ADMIN_USERS).header(HttpHeaders.AUTHORIZATION, admin)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.teamId").value("team-02"));
    }
}