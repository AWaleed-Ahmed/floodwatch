/*
 * File:    VolunteerRegistrationTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: HTTP tests for resident self-registration as a volunteer.
 */


package com.floodwatch.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.floodwatch.model.Volunteer;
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


/**
 * Calls POST /api/volunteers/register through MockMvc against the in-memory test storage.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestStorageConfig.class)
class VolunteerRegistrationTest {


    private static final String REGISTER = "/api/volunteers/register";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private VolunteerRepository volunteers;

    private List<Volunteer> snapshot;

    /**
     * Captures existing volunteers before each test.
     */


    @BeforeEach
    void captureState() {
        snapshot = List.copyOf(volunteers.findAll());
    }

    /**
     * Restores volunteers after each test.
     */


    @AfterEach
    void restoreState() {
        for (Volunteer current : List.copyOf(volunteers.findAll()))
        {
            volunteers.delete(current.id());
        }
        for (Volunteer saved : snapshot)
        {
            volunteers.save(saved);
        }
    }

    /**
     * A signed-in resident can register as an unassigned volunteer; guests and non-residents are rejected.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void residentCanRegisterAsUnassignedVolunteer() throws Exception {
        String residentToken = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");
        String payload = """
                {"name":"Ali Raza","phone":"03001234567","skills":["First aid","Swimming"],"teamId":"team-01","available":true}
                """;

        mvc.perform(post(REGISTER)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + residentToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Ali Raza"))
                .andExpect(jsonPath("$.teamId").doesNotExist());

        mvc.perform(post(REGISTER)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isForbidden());

        mvc.perform(post(REGISTER)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isUnauthorized());
    }
}