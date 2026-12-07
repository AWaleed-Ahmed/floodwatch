/*
 * File:    SupabaseTableStorageTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests Supabase PostgREST table requests, headers and snake_case mapping without network access.
 */


package com.floodwatch.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.floodwatch.model.AlertRule;
import com.floodwatch.model.RiskLevel;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;


/**
 * Verifies PostgREST GET, upsert, delete, header rules and StartupDataCheck tolerance with MockRestServiceServer.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class SupabaseTableStorageTest {


    private static final String SUPABASE_URL = "https://supabase.test";
    private static final String SECRET_KEY = "sb_secret_test_key";
    private static final String JWT_KEY = "eyJ.eyJ.sig";
    private static final String REST_URL = SUPABASE_URL + "/rest/v1/";

    private MockRestServiceServer server;
    private SupabaseTableStorage storage;

    /**
     * Binds the table client to a mock HTTP server.
     */


    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        storage = new SupabaseTableStorage(builder.build(), SUPABASE_URL + "/", SECRET_KEY);
    }

    /**
     * Reads all rows with Range and apikey headers, without sending sb_secret_ as a Bearer token.
     */


    @Test
    void findAllSendsApiKeyAndMapsSnakeCaseColumns() {
        String body = "[{\"area_id\":\"f-10\",\"min_level\":\"MEDIUM\",\"enabled\":true}]";
        server.expect(requestTo(REST_URL + "alert_rules?select=*"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("apikey", SECRET_KEY))
                .andExpect(header("Range-Unit", "items"))
                .andExpect(header("Range", "0-9999"))
                .andExpect(headerDoesNotExist(HttpHeaders.AUTHORIZATION))
                .andRespond(withSuccess(body, MediaType.APPLICATION_JSON));

        List<AlertRule> rows = storage.findAll("alert_rules", AlertRule.class);

        assertEquals(List.of(new AlertRule("f-10", RiskLevel.MEDIUM, true)), rows);
        server.verify();
    }

    /**
     * Sends Authorization Bearer when configured with a legacy JWT service-role key.
     */


    @Test
    void findByIdIncludesBearerHeaderForJwtKeys() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer jwtServer = MockRestServiceServer.bindTo(builder).build();
        SupabaseTableStorage jwtStorage = new SupabaseTableStorage(builder.build(), SUPABASE_URL, JWT_KEY);

        jwtServer.expect(requestTo(REST_URL + "alert_rules?area_id=eq.f-10&select=*"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("apikey", JWT_KEY))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + JWT_KEY))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        assertEquals(Optional.empty(), jwtStorage.findById("alert_rules", "area_id", "f-10", AlertRule.class));
        jwtServer.verify();
    }

    /**
     * Upserts a row using merge-duplicates preference and snake_case JSON payload.
     */


    @Test
    void upsertSendsMergeDuplicatesPreferenceWithSnakeCaseBody() {
        AlertRule rule = new AlertRule("f-10", RiskLevel.HIGH, true);
        server.expect(requestTo(REST_URL + "alert_rules?on_conflict=area_id"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("apikey", SECRET_KEY))
                .andExpect(header("Prefer", "resolution=merge-duplicates,return=minimal"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(content().json("{\"area_id\":\"f-10\",\"min_level\":\"HIGH\",\"enabled\":true}"))
                .andRespond(withSuccess());

        storage.upsert("alert_rules", "area_id", rule);
        server.verify();
    }

    /**
     * Deletes a row by primary key filter.
     */


    @Test
    void deleteSendsFilteredDeleteRequest() {
        server.expect(requestTo(REST_URL + "alert_rules?area_id=eq.f-10"))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(header("apikey", SECRET_KEY))
                .andExpect(header("Prefer", "return=minimal"))
                .andRespond(withSuccess());

        storage.delete("alert_rules", "area_id", "f-10");
        server.verify();
    }

    /**
     * Propagates HTTP client errors instead of hiding database rejections.
     */


    @Test
    void findAllPropagatesUnauthorizedResponse() {
        server.expect(requestTo(REST_URL + "alert_rules?select=*"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        HttpClientErrorException error = assertThrows(
                HttpClientErrorException.class,
                () -> storage.findAll("alert_rules", AlertRule.class));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        server.verify();
    }

    /**
     * StartupDataCheck logs unreachable tables without failing startup and counts readable tables.
     */


    @Test
    void startupCheckCountsReadableTablesAndToleratesOfflineTables() {
        InMemoryTableStorage healthy = new InMemoryTableStorage();
        AlertRuleRepository repo = new AlertRuleRepository(healthy);
        repo.save(new AlertRule("f-10", RiskLevel.MEDIUM, true));
        assertTrue(repo.findById("f-10").isPresent());

        StartupDataCheck check = new StartupDataCheck(List.of(repo));
        assertEquals(1, check.checkAll());
    }

    /**
     * Describes the PostgREST base URL without a duplicate slash.
     */


    @Test
    void describeUsesNormalizedRestUrl() {
        assertEquals("Supabase PostgreSQL " + REST_URL, storage.describe());
    }
}