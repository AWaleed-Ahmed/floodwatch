/*
 * File:    EmailControllerTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: HTTP-level checks for one-click email unsubscribe and the alert email setting.
 */


package com.floodwatch.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.floodwatch.security.UnsubscribeTokens;
import com.floodwatch.support.TestStorageConfig;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;


/**
 * Registers a resident through the API, then checks that the unsubscribe link turns emails off without a login,
 * that bad links are refused, and that the signed-in resident can see and change the setting.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestStorageConfig.class)
class EmailControllerTest {


    private static final String PREFERENCES = "/api/email/preferences";
    private static final String UNSUBSCRIBE = "/api/email/unsubscribe";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JsonMapper json;

    @Autowired
    private UnsubscribeTokens tokens;

    /**
     * A new resident starts opted out. After opting in, a signed link turns emails off with one POST; a repeated POST is harmless, a forged
     * or missing token gives 400, and the resident can turn emails back on.
     *
     * @throws Exception when a request cannot be performed
     */


    @Test
    void unsubscribeLinkTurnsEmailsOffAndResidentCanTurnThemBackOn() throws Exception {
        MvcResult registered = mvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"mailtest@example.com\",\"password\":\"password123\",\"displayName\":\"Mail Test\",\"areaId\":\"mingora\",\"termsVersion\":\"2026-12-09\",\"acceptTerms\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode body = json.readTree(registered.getResponse().getContentAsString());
        String bearer = "Bearer " + body.path("token").asString();
        String userId = body.path("user").path("id").asString();

        mvc.perform(get(PREFERENCES).header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.email").value("mailtest@example.com"));
        mvc.perform(get("/api/subscriptions/mine").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].areaId").value("mingora"))
                .andExpect(jsonPath("$[0].minLevel").value("MEDIUM"));

        mvc.perform(put(PREFERENCES).header(HttpHeaders.AUTHORIZATION, bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true));

        String token = tokens.tokenFor(userId);
        mvc.perform(post(UNSUBSCRIBE).param("token", tokens.tokenFor("user-someone-else") + "x"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(UNSUBSCRIBE))
                .andExpect(status().isBadRequest());
        mvc.perform(post(UNSUBSCRIBE).param("token", token))
                .andExpect(status().isNoContent());
        mvc.perform(post(UNSUBSCRIBE).param("token", token)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .content("List-Unsubscribe=One-Click"))
                .andExpect(status().isNoContent());

        mvc.perform(get(PREFERENCES).header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(jsonPath("$.enabled").value(false));
        mvc.perform(put(PREFERENCES).header(HttpHeaders.AUTHORIZATION, bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true));
    }

    /**
     * The email setting needs a login.
     *
     * @throws Exception when a request cannot be performed
     */


    @Test
    void preferencesNeedALogin() throws Exception {
        mvc.perform(get(PREFERENCES))
                .andExpect(status().isUnauthorized());
    }
}