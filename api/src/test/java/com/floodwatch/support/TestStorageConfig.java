/*
 * File:    TestStorageConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Provides an in-memory TableStorage seeded from test fixtures for Spring integration tests.
 */


package com.floodwatch.support;

import com.floodwatch.model.AlertRule;
import com.floodwatch.model.Area;
import com.floodwatch.model.Role;
import com.floodwatch.model.Shelter;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.InMemoryTableStorage;
import com.floodwatch.repository.TableStorage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;


/**
 * Import this configuration in a Spring test that writes data. Every seeded fixture is loaded into
 * an isolated in-memory TableStorage instance so test-data files are never modified.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@TestConfiguration
public class TestStorageConfig {


    private static final Instant SEED_TIME = Instant.parse("2026-09-01T06:00:00Z");

    /**
     * Creates the in-memory table storage seeded with test fixtures.
     *
     * @return seeded in-memory table storage
     */


    @Bean
    @Primary
    public TableStorage testTableStorage() {
        InMemoryTableStorage storage = new InMemoryTableStorage();
        JsonMapper json = JsonMapper.builder().build();
        for (Area area : readArray(json, "areas.json", Area[].class))
        {
            storage.upsert("areas", "id", area);
        }
        for (Shelter shelter : readArray(json, "shelters.json", Shelter[].class))
        {
            storage.upsert("shelters", "id", shelter);
        }
        for (AlertRule rule : readArray(json, "alert-rules.json", AlertRule[].class))
        {
            storage.upsert("alert_rules", "area_id", rule);
        }
        for (SeedUser seed : readArray(json, "users.json", SeedUser[].class))
        {
            storage.upsert("users", "id", new UserAccount(
                    seed.id(), seed.username() + "@example.com", seed.username(),
                    seed.passwordHash(), seed.displayName(), seed.role(), seed.teamId(), SEED_TIME, null, null, false));
        }
        return storage;
    }

    /**
     * Reads one seeded JSON array from the test classpath.
     *
     * @param json JSON mapper
     * @param name fixture file name
     * @param type target array class
     * @param <T>  element type
     * @return parsed array elements
     * @throws UncheckedIOException when the fixture cannot be read
     */


    private static <T> T[] readArray
    (
        JsonMapper json,
        String name,
        Class<T[]> type
    ) {
        try
        {
            String text = new ClassPathResource("test-data/" + name).getContentAsString(StandardCharsets.UTF_8);
            return json.readValue(text, type);
        }
        catch (IOException e)
        {
            throw new UncheckedIOException(e);
        }
    }


    /**
     * Shape of rows in test-data/users.json before adding email and createdAt.
     *
     * @param id           user id
     * @param username     login handle
     * @param passwordHash BCrypt hash
     * @param displayName  display name
     * @param role         user role
     * @param teamId       optional team id
     * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
     */


    private record SeedUser
    (
        String id, String username, String passwordHash, String displayName,
        Role role,
        String teamId
    ) {


    }
}