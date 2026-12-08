/*
 * File:    StorageConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Chooses Supabase PostgreSQL or in-memory table storage at startup.
 */


package com.floodwatch.repository;

import com.floodwatch.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;


/**
 * Chooses the table backend at startup: Supabase PostgreSQL when both settings
 * are filled in, otherwise an in-memory store.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Configuration
public class StorageConfig {


    private static final Logger LOG = LoggerFactory.getLogger(StorageConfig.class);

    /**
     * Creates the single TableStorage used by every repository.
     *
     * @param props application settings
     * @param http  shared HTTP client
     * @return Supabase PostgreSQL storage or in-memory storage
     */


    @Bean
    public TableStorage tableStorage
    (
        AppProperties props,
        RestClient http
    ) {
        AppProperties.Storage settings = props.storage();
        TableStorage storage = settings.useSupabase()
                ? new SupabaseTableStorage(http, settings.supabaseUrl(), settings.supabaseKey())
                : new InMemoryTableStorage();
        LOG.info("FloodWatch storage: {}", storage.describe());
        return storage;
    }
}