/*
 * File:    AuthControllerTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: HTTP-level checks for Java registration, login, /me, role rules, and admin staff creation.
 */


package com.floodwatch.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.floodwatch.support.TestLogins;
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
 * Verifies Java-managed resident registration, password sign-in, JWT verification, role rules,
 * and admin provisioning of responder and coordinator accounts.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestStorageConfig.class)
class AuthControllerTest {


    private static final String REGISTER = "/api/auth/register";
    private static final String LOGIN = "/api/auth/login";
    private static final String ME = "/api/auth/me";
    private static final String ADMIN_USERS = "/api/admin/users";
    private static final String TEAM = "/api/test-only/team";
    private static final String ANYONE = "/api/test-only/anyone";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JsonMapper json;

    /**
     * A new resident registers with email, password and display name, receives a JWT, and can call /me.
     * Duplicate emails return 409 Conflict.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void residentCanRegisterAndCallMeAndDuplicateEmailReturnsConflict() throws Exception {
        String body = """
                {"email":"newresident@example.com","password":"password123","displayName":"New Resident","areaId":"nowshera","termsVersion":"2026-12-09","acceptTerms":true}
                """;
        MvcResult result = mvc.perform(post(REGISTER)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("newresident"))
                .andExpect(jsonPath("$.user.displayName").value("New Resident"))
                .andExpect(jsonPath("$.user.role").value("RESIDENT"))
                .andReturn();

        JsonNode tree = json.readTree(result.getResponse().getContentAsString());
        String jwt = tree.path("token").asString();

        mvc.perform(get(ME).header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("newresident"))
                .andExpect(jsonPath("$.role").value("RESIDENT"));

        mvc.perform(post(REGISTER)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isConflict());
    }

    /**
     * Registration without accepting the Terms of Service is refused with 400, so the web form cannot be bypassed,
     * and the email stays free for a later sign-up that does accept them.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void registrationWithoutTermsIsRefused() throws Exception {
        mvc.perform(post(REGISTER)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"noterms@example.com\",\"password\":\"password123\",\"displayName\":\"No Terms\",\"areaId\":\"nowshera\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("You must accept the Terms of Service to sign up."));
        mvc.perform(post(REGISTER)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"noterms@example.com\",\"password\":\"password123\",\"displayName\":\"No Terms\",\"areaId\":\"nowshera\",\"termsVersion\":\"2026-12-09\",\"acceptTerms\":true}"))
                .andExpect(status().isCreated());
    }

    /**
     * Seeded users can sign in with email and password, while wrong passwords return 401.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void seededUserCanLoginAndWrongPasswordReturns401() throws Exception {
        mvc.perform(post(LOGIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"resident1@example.com\",\"password\":\"resident1-demo\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.id").value("user-resident1"))
                .andExpect(jsonPath("$.user.role").value("RESIDENT"));

        mvc.perform(post(LOGIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"resident1@example.com\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());
    }

    /**
     * An admin can add responder and coordinator accounts, and those staff accounts can sign in immediately.
     * Non-admins are rejected with 403.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void adminCanCreateResponderAndCoordinatorWhoCanLogin() throws Exception {
        String adminToken = TestLogins.tokenFor(mvc, "admin1", "admin1-demo");
        String residentToken = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");

        String staffPayload = """
                {"email":"field.responder@example.com","password":"staff-password-1","displayName":"Field Responder","role":"RESPONDER"}
                """;
        mvc.perform(post(ADMIN_USERS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + residentToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(staffPayload))
                .andExpect(status().isForbidden());

        mvc.perform(post(ADMIN_USERS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(staffPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("field.responder"))
                .andExpect(jsonPath("$.role").value("RESPONDER"));

        mvc.perform(post(ADMIN_USERS)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"lead.coord@example.com\",\"password\":\"coord-password-1\",\"displayName\":\"Lead Coordinator\",\"role\":\"COORDINATOR\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("COORDINATOR"));

        mvc.perform(post(LOGIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"field.responder@example.com\",\"password\":\"staff-password-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("RESPONDER"));

        mvc.perform(post(LOGIN)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"lead.coord@example.com\",\"password\":\"coord-password-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("COORDINATOR"));
    }

    /**
     * /me returns the verified caller's application profile without authentication secrets.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void meReturnsTheCallerProfile() throws Exception {
        String token = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");
        mvc.perform(get(ME).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("user-resident1"))
                .andExpect(jsonPath("$.username").value("resident1"))
                .andExpect(jsonPath("$.displayName").value("Resident One"))
                .andExpect(jsonPath("$.role").value("RESIDENT"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    /**
     * /me requires a valid bearer token.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mvc.perform(get(ME))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    /**
     * Malformed or unknown tokens are refused as unauthorized.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void malformedAuthorizationHeadersReturn401() throws Exception {
        String token = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");
        String[] headers = {
            "Bearer",
            "Bearer ",
            "Bearer  " + token,
            "Bearer " + token + " ",
            "Basic xyz",
            "",
            "Bearer test.unknown",
            "Bearer invalid.jwt.token"
        };
        for (String header : headers)
        {
            mvc.perform(get(ME).header(HttpHeaders.AUTHORIZATION, header))
                    .andExpect(status().isUnauthorized());
        }
    }

    /**
     * Role rules reject a resident, allow a responder, and require authentication.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void roleRuleReturns403ForWrongRoleAnd401ForNoToken() throws Exception {
        String resident = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");
        String responder = TestLogins.tokenFor(mvc, "responder1", "responder1-demo");
        mvc.perform(get(TEAM).header(HttpHeaders.AUTHORIZATION, "Bearer " + resident))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
        mvc.perform(get(TEAM).header(HttpHeaders.AUTHORIZATION, "Bearer " + responder))
                .andExpect(status().isOk());
        mvc.perform(get(TEAM))
                .andExpect(status().isUnauthorized());
    }

    /**
     * A method-level role rule overrides its class-level rule for authenticated users.
     *
     * @throws Exception when the request cannot be performed
     */


    @Test
    void methodRuleOverridesClassRule() throws Exception {
        String resident = TestLogins.tokenFor(mvc, "resident1", "resident1-demo");
        mvc.perform(get(ANYONE).header(HttpHeaders.AUTHORIZATION, "Bearer " + resident))
                .andExpect(status().isOk())
                .andExpect(content().string("resident1"));
        mvc.perform(get(ANYONE))
                .andExpect(status().isUnauthorized());
    }
}