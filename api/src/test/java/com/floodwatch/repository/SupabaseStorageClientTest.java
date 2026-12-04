/*
 * File:    SupabaseStorageClientTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests Supabase JSON storage requests and missing-file handling without network access.
 */


package com.floodwatch.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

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
 * Verifies Supabase object requests, credentials, upserts and errors with a mock HTTP server.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class SupabaseStorageClientTest {


    private static final String SUPABASE_URL = "https://supabase.test";
    private static final String BUCKET = "floodwatch-data";
    private static final String KEY = "test-secret-key";
    private static final String FILE_NAME = "areas.json";
    private static final String OBJECT_URL = SUPABASE_URL + "/storage/v1/object/" + BUCKET + "/";

    private MockRestServiceServer server;
    private SupabaseStorageClient storage;

    /**
     * Binds the storage client to a mock server.
     */


    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        storage = new SupabaseStorageClient(builder.build(), SUPABASE_URL + "/", BUCKET, KEY);
    }

    /**
     * Reads a JSON object and checks that both Supabase authentication headers are sent.
     */


    @Test
    void readSendsAuthenticationHeadersAndReturnsJson() {
        String json = "[{\"id\":\"i-9\"}]";
        server.expect(requestTo(OBJECT_URL + FILE_NAME))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + KEY))
                .andExpect(header("apikey", KEY))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        assertEquals(Optional.of(json), storage.read(FILE_NAME));
        server.verify();
    }

    /**
     * Treats a missing object response as an empty result.
     */


    @Test
    void readReturnsEmptyWhenObjectIsNotFound() {
        server.expect(requestTo(OBJECT_URL + FILE_NAME))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertEquals(Optional.empty(), storage.read(FILE_NAME));
        server.verify();
    }

    /**
     * Handles the alternate bad-request status Supabase may use for a missing object.
     */


    @Test
    void readReturnsEmptyWhenSupabaseUsesBadRequestForMissingObject() {
        server.expect(requestTo(OBJECT_URL + FILE_NAME))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST));

        assertEquals(Optional.empty(), storage.read(FILE_NAME));
        server.verify();
    }

    /**
     * Propagates authentication failures instead of treating them as missing objects.
     */


    @Test
    void readPropagatesUnauthorizedResponse() {
        server.expect(requestTo(OBJECT_URL + FILE_NAME))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        HttpClientErrorException error = assertThrows(
                HttpClientErrorException.class,
                () -> storage.read(FILE_NAME));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        server.verify();
    }

    /**
     * Writes JSON using an authenticated upsert request.
     */


    @Test
    void writeSendsAuthenticatedUpsert() {
        String json = "[{\"id\":\"i-9\"}]";
        server.expect(requestTo(OBJECT_URL + FILE_NAME))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + KEY))
                .andExpect(header("apikey", KEY))
                .andExpect(header("x-upsert", "true"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(content().string(json))
                .andRespond(withSuccess());

        storage.write(FILE_NAME, json);
        server.verify();
    }

    /**
     * Describes the bucket without preserving a duplicate slash from the project URL.
     */


    @Test
    void describeUsesNormalizedBucketUrl() {
        assertEquals("Supabase bucket " + OBJECT_URL, storage.describe());
    }
}