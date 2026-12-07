/*
 * File:    SupabaseTableStorage.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Supabase PostgreSQL persistence via the PostgREST API.
 */


package com.floodwatch.repository;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.json.JsonMapper;


/**
 * Stores and reads FloodWatch tables through Supabase PostgREST (/rest/v1).
 * Keeps the server-only secret key on the backend and translates between Java camelCase records and
 * PostgreSQL snake_case columns.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class SupabaseTableStorage implements TableStorage {


    private static final String REST_PATH = "/rest/v1/";
    private static final String USER_AGENT = "FloodWatchApi/1.0";
    private static final String FULL_RANGE = "0-9999";

    private final RestClient http;
    private final JsonMapper snakeJson;
    private final String restBaseUrl;
    private final String key;

    /**
     * Creates a Supabase PostgREST client.
     *
     * @param http        shared HTTP client
     * @param supabaseUrl Supabase project URL
     * @param key         Supabase secret or service-role key
     */


    public SupabaseTableStorage
    (
        RestClient http,
        String supabaseUrl, String key
    ) {
        this.http = http;
        this.snakeJson = JsonMapper.builder()
                .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
                .build();
        this.restBaseUrl = supabaseUrl.replaceAll("/+$", "") + REST_PATH;
        this.key = key;
    }

    /**
     * Reads all rows from the given Supabase table.
     *
     * @param table table name
     * @param type  entity class
     * @param <T>   entity type
     * @return list of entities, or an empty list when no rows exist
     */


    @Override
    public <T> List<T> findAll
    (
        String table,
        Class<T> type
    ) {
        String body = http.get()
                .uri(restBaseUrl + table + "?select=*")
                .headers(headers -> {
                    applyAuth(headers);
                    headers.set("Accept", MediaType.APPLICATION_JSON_VALUE);
                    headers.set("Range-Unit", "items");
                    headers.set("Range", FULL_RANGE);
                })
                .retrieve()
                .body(String.class);
        return parseList(body, type);
    }

    /**
     * Finds one row by primary key column.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param id       primary key value
     * @param type     entity class
     * @param <T>      entity type
     * @return the matching entity, or empty when not found
     */


    @Override
    public <T> Optional<T> findById
    (
        String table, String idColumn, String id,
        Class<T> type
    ) {
        String uri = restBaseUrl + table + "?" + idColumn + "=eq." + encode(id) + "&select=*";
        String body = http.get()
                .uri(uri)
                .headers(headers -> {
                    applyAuth(headers);
                    headers.set("Accept", MediaType.APPLICATION_JSON_VALUE);
                })
                .retrieve()
                .body(String.class);
        List<T> rows = parseList(body, type);
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    /**
     * Inserts or updates one row using PostgREST conflict resolution on the primary
     * key column.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param item     entity to save
     */


    @Override
    public void upsert
    (
        String table, String idColumn,
        Object item
    ) {
        String payload = snakeJson.writeValueAsString(item);
        http.post()
                .uri(restBaseUrl + table + "?on_conflict=" + idColumn)
                .headers(headers -> {
                    applyAuth(headers);
                    headers.set("Prefer", "resolution=merge-duplicates,return=minimal");
                })
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .toBodilessEntity();
    }

    /**
     * Deletes one row by primary key column.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param id       primary key value
     */


    @Override
    public void delete
    (
        String table, String idColumn, String id
    ) {
        String uri = restBaseUrl + table + "?" + idColumn + "=eq." + encode(id);
        http.delete()
                .uri(uri)
                .headers(headers -> {
                    applyAuth(headers);
                    headers.set("Prefer", "return=minimal");
                })
                .retrieve()
                .toBodilessEntity();
    }

    /**
     * Describes the PostgreSQL endpoint for startup logs.
     *
     * @return short backend description
     */


    @Override
    public String describe() {
        return "Supabase PostgreSQL " + restBaseUrl;
    }

    /**
     * Applies Supabase authentication headers without passing non-JWT secret keys
     * as Bearer tokens.
     *
     * @param headers outgoing request headers
     */


    private void applyAuth
    (
        org.springframework.http.HttpHeaders headers
    ) {
        headers.set("apikey", key);
        headers.set("User-Agent", USER_AGENT);
        if (isJwt(key))
        {
            headers.setBearerAuth(key);
        }
    }

    /**
     * Checks whether the configured key is a 3-part JWT rather than an sb_secret_
     * key.
     *
     * @param value API key text
     * @return true when the key has two dots
     */


    private static boolean isJwt
    (
        String value
    ) {
        int first = value.indexOf('.');
        return first > 0 && value.indexOf('.', first + 1) > first + 1;
    }

    /**
     * Parses a JSON array response into entity instances.
     *
     * @param body raw JSON array text
     * @param type entity class
     * @param <T>  entity type
     * @return parsed list, empty when body is null or blank
     */


    private <T> List<T> parseList
    (
        String body,
        Class<T> type
    ) {
        if (body == null || body.isBlank())
        {
            return List.of();
        }
        List<T> items = snakeJson.readValue(body, snakeJson.getTypeFactory().constructCollectionType(List.class, type));
        return items == null ? List.of() : List.copyOf(items);
    }

    /**
     * URL-encodes a query filter value for PostgREST.
     *
     * @param value raw identifier
     * @return UTF-8 URL-encoded value
     */


    private static String encode
    (
        String value
    ) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}