/*
 * File:    StorageConfigTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests selection between Supabase storage and the local fallback.
 */


package com.floodwatch.repository;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;

import com.floodwatch.config.AppProperties;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;


/**
 * Verifies that storage configuration uses Supabase only when both settings are present.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class StorageConfigTest {


    private static final StorageConfig CONFIG = new StorageConfig();

    /**
     * Selects Supabase storage when both the project URL and secret key are configured.
     */


    @Test
    void selectsSupabaseWhenUrlAndKeyArePresent() {
        JsonStorage storage = CONFIG.jsonStorage(properties("https://supabase.test", "test-secret"), RestClient.create());

        assertInstanceOf(SupabaseStorageClient.class, storage);
    }

    /**
     * Falls back to local storage when the Supabase URL is missing.
     */


    @Test
    void selectsLocalStorageWhenUrlIsMissing() {
        JsonStorage storage = CONFIG.jsonStorage(properties("", "test-secret"), RestClient.create());

        assertInstanceOf(LocalFileStorage.class, storage);
    }

    /**
     * Falls back to local storage when the Supabase key is missing.
     */


    @Test
    void selectsLocalStorageWhenKeyIsMissing() {
        JsonStorage storage = CONFIG.jsonStorage(properties("https://supabase.test", ""), RestClient.create());

        assertInstanceOf(LocalFileStorage.class, storage);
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
                new AppProperties.Storage("local-data", supabaseUrl, supabaseKey, "floodwatch-data"),
                new AppProperties.Cors(List.of()),
                new AppProperties.Auth(8),
                new AppProperties.Support(null));
    }
}