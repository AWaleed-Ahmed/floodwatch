/*
 * File:    StorageConfigTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests selection between Supabase PostgreSQL storage and the in-memory fallback.
 */


package com.floodwatch.repository;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;

import com.floodwatch.config.AppProperties;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;


/**
 * Verifies that storage configuration uses Supabase PostgreSQL only when both settings are present.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class StorageConfigTest {


    private static final StorageConfig CONFIG = new StorageConfig();

    /**
     * Selects Supabase PostgreSQL storage when both the project URL and secret key are configured.
     */


    @Test
    void selectsSupabaseWhenUrlAndKeyArePresent() {
        TableStorage storage = CONFIG.tableStorage(properties("https://supabase.test", "test-secret"), RestClient.create());

        assertInstanceOf(SupabaseTableStorage.class, storage);
    }

    /**
     * Falls back to in-memory storage when the Supabase URL is missing.
     */


    @Test
    void selectsInMemoryStorageWhenUrlIsMissing() {
        TableStorage storage = CONFIG.tableStorage(properties("", "test-secret"), RestClient.create());

        assertInstanceOf(InMemoryTableStorage.class, storage);
    }

    /**
     * Falls back to in-memory storage when the Supabase key is missing.
     */


    @Test
    void selectsInMemoryStorageWhenKeyIsMissing() {
        TableStorage storage = CONFIG.tableStorage(properties("https://supabase.test", ""), RestClient.create());

        assertInstanceOf(InMemoryTableStorage.class, storage);
    }

    /**
     * Builds application settings with the requested storage configuration.
     *
     * @param supabaseUrl project URL
     * @param supabaseKey secret key
     * @return test application settings
     */


    private AppProperties properties
    (
        String supabaseUrl, String supabaseKey
    ) {
        return new AppProperties(
                new AppProperties.OpenMeteo("forecast", "flood", "archive", "elevation"),
                new AppProperties.Http("test", 1024),
                new AppProperties.Cache(30),
                new AppProperties.Alerts(15, 6, false, 30, 10),
                new AppProperties.Storage(supabaseUrl, supabaseKey),
                new AppProperties.Cors(List.of()),
                new AppProperties.Support(null),
                new AppProperties.Auth(""),
                null);
    }
}