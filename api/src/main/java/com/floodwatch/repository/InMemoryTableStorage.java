/*
 * File:    InMemoryTableStorage.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: In-memory TableStorage implementation for tests and offline runs without Supabase.
 */


package com.floodwatch.repository;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.json.JsonMapper;


/**
 * Keeps serialized snake_case table rows in memory, exercising the same Jackson
 * mapping used for Supabase PostgREST without making network calls.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class InMemoryTableStorage implements TableStorage {


    private final JsonMapper snakeJson = JsonMapper.builder()
            .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
            .build();
    private final Map<String, Map<String, String>> tables = new ConcurrentHashMap<>();

    /**
     * Returns every row stored in the named table.
     *
     * @param table table name
     * @param type  entity class
     * @param <T>   entity type
     * @return immutable list of deserialized rows
     */


    @Override
    public <T> List<T> findAll
    (
        String table,
        Class<T> type
    ) {
        Map<String, String> rows = tables.get(table);
        if (rows == null)
        {
            return List.of();
        }
        synchronized (rows)
        {
            List<T> result = new ArrayList<>(rows.size());
            for (String rowJson : rows.values())
            {
                result.add(snakeJson.readValue(rowJson, type));
            }
            return List.copyOf(result);
        }
    }

    /**
     * Returns one row by primary key if present.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param id       primary key value
     * @param type     entity class
     * @param <T>      entity type
     * @return matching entity, or empty when missing
     */


    @Override
    public <T> Optional<T> findById
    (
        String table, String idColumn, String id,
        Class<T> type
    ) {
        Map<String, String> rows = tables.get(table);
        if (rows == null)
        {
            return Optional.empty();
        }
        synchronized (rows)
        {
            String rowJson = rows.get(id);
            return rowJson == null ? Optional.empty() : Optional.of(snakeJson.readValue(rowJson, type));
        }
    }

    /**
     * Inserts or replaces one row in the table map.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param item     entity to store
     */


    @Override
    public void upsert
    (
        String table, String idColumn,
        Object item
    ) {
        String rowJson = snakeJson.writeValueAsString(item);
        JsonNode node = snakeJson.readTree(rowJson);
        JsonNode idNode = node.get(idColumn);
        if (idNode == null || idNode.isNull())
        {
            throw new IllegalArgumentException("Missing id column '" + idColumn + "' for table " + table);
        }
        String id = idNode.asString();
        Map<String, String> rows = tables.computeIfAbsent(table, ignored -> new LinkedHashMap<>());
        synchronized (rows)
        {
            rows.put(id, rowJson);
        }
    }

    /**
     * Removes the row with the given id if present.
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
        Map<String, String> rows = tables.get(table);
        if (rows == null)
        {
            return;
        }
        synchronized (rows)
        {
            rows.remove(id);
        }
    }

    /**
     * Describes this in-memory table store.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "In-memory table storage (Supabase URL not configured)";
    }
}