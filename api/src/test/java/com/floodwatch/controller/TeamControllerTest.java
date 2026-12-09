/*
 * File:    TeamControllerTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: HTTP tests for creating and deleting response teams as coordinators and administrators.
 */


package com.floodwatch.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.floodwatch.model.Team;
import com.floodwatch.model.Volunteer;
import com.floodwatch.repository.TeamRepository;
import com.floodwatch.repository.VolunteerRepository;
import com.floodwatch.support.TestLogins;
import com.floodwatch.support.TestStorageConfig;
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
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.json.JsonMapper;


/**
 * Calls the response team endpoints through MockMvc against the in-memory test storage.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestStorageConfig.class)
class TeamControllerTest {


    private static final String TEAMS = "/api/teams";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TeamRepository teams;

    @Autowired
    private VolunteerRepository volunteers;

    @Autowired
    private JsonMapper json;

    private List<Team> snapshot;
    private List<Volunteer> volunteerSnapshot;

    /**
     * Captures existing teams before each test.
     */


    @BeforeEach
    void captureState() {
        snapshot = List.copyOf(teams.findAll());
        volunteerSnapshot = List.copyOf(volunteers.findAll());
    }

    /**
     * Restores teams after each test.
     */


    @AfterEach
    void restoreState() {
        for (Team current : List.copyOf(teams.findAll()))
        {
            teams.delete(current.id());
        }
        for (Team saved : snapshot)
        {
            teams.save(saved);
        }
        for (Volunteer current : List.copyOf(volunteers.findAll()))
        {
            volunteers.delete(current.id());
        }
        for (Volunteer saved : volunteerSnapshot)
        {
            volunteers.save(saved);
        }
    }

    /**
     * Coordinators and administrators can create and delete response teams; duplicate names return 409.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void coordinatorAndAdminCanCreateAndDeleteTeamsAndDuplicatesReturnConflict() throws Exception {
        String coordinatorToken = TestLogins.tokenFor(mvc, "coordinator1", "coordinator1-demo");
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");

        MvcResult created = mvc.perform(post(TEAMS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + coordinatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Rapid Boat Unit\",\"memberCount\":12}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Rapid Boat Unit"))
                .andExpect(jsonPath("$.memberCount").value(12))
                .andReturn();

        String teamId = json.readTree(created.getResponse().getContentAsString()).path("id").asString();

        mvc.perform(post(TEAMS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"rapid boat unit\",\"memberCount\":10}"))
                .andExpect(status().isConflict());

        mvc.perform(delete(TEAMS + "/" + teamId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mvc.perform(delete(TEAMS + "/" + teamId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    /**
     * Responders, residents, and unauthenticated callers cannot create or delete response teams.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void respondersResidentsAndGuestsAreRejectedFromCreatingOrDeletingTeams() throws Exception {
        String responderToken = TestLogins.tokenFor(mvc, "responder1", "responder1-demo");
        String residentToken = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");

        for (String token : new String[]{responderToken, residentToken})
        {
            mvc.perform(post(TEAMS)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"Field Unit\",\"memberCount\":6}"))
                    .andExpect(status().isForbidden());
            mvc.perform(delete(TEAMS + "/team-01")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden());
        }

        mvc.perform(post(TEAMS)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Field Unit\",\"memberCount\":6}"))
                .andExpect(status().isUnauthorized());
    }

    /**
     * Adding a volunteer associated with a response team increments that team's member count.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void addingVolunteerToTeamIncrementsMemberCount() throws Exception {
        String coordinatorToken = TestLogins.tokenFor(mvc, "coordinator1", "coordinator1-demo");
        MvcResult created = mvc.perform(post(TEAMS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + coordinatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Medical Squad\",\"memberCount\":4}"))
                .andExpect(status().isCreated())
                .andReturn();
        String teamId = json.readTree(created.getResponse().getContentAsString()).path("id").asString();

        mvc.perform(post("/api/volunteers")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + coordinatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Sana Tariq\",\"phone\":\"03005554444\",\"skills\":[\"First aid\"],\"teamId\":\"" + teamId + "\",\"available\":true}"))
                .andExpect(status().isCreated());

        int updatedMembers = teams.findById(teamId).orElseThrow().memberCount();
        org.assertj.core.api.Assertions.assertThat(updatedMembers).isEqualTo(5);
    }
}