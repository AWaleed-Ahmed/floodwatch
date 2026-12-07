/*
 * File:    IncidentTestConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Test wiring for incidents: in-memory table storage seeded from test-data, a fixed clock and fake listeners.
 */


package com.floodwatch.support;

import com.floodwatch.model.Area;
import com.floodwatch.model.Shelter;
import com.floodwatch.model.Team;
import com.floodwatch.repository.InMemoryTableStorage;
import com.floodwatch.repository.TableStorage;
import com.floodwatch.service.incidents.IncidentListener;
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
 * Gives incident tests their own copy of the seed data in memory, so writes never reach test-data on disk.
 * The clock starts at a fixed instant and only moves when a test moves it. One listener records every change
 * and another always fails, to prove that a failing listener does not undo a change.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@TestConfiguration
public class IncidentTestConfig {


    private static final String SEED_FOLDER = "test-data/";
    private static final Instant START = Instant.parse("2026-09-01T06:00:00Z");

    /**
     * Creates in-memory table storage holding a copy of the seed fixtures.
     *
     * @return storage that keeps every table in memory
     */


    @Bean
    @Primary
    public TableStorage inMemoryStorage() {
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
        for (Team team : readArray(json, "teams.json", Team[].class))
        {
            storage.upsert("teams", "id", team);
        }
        return storage;
    }

    /**
     * Creates the clock used by the application during the test.
     *
     * @return a clock fixed at the start instant until a test advances it
     */


    @Bean
    @Primary
    public MutableClock testClock() {
        return new MutableClock(START);
    }

    /**
     * Creates the listener that records every status change.
     *
     * @return the recording listener
     */


    @Bean
    public RecordingIncidentListener recordingListener() {
        return new RecordingIncidentListener();
    }

    /**
     * Creates a listener that always throws, so tests can prove a change survives it.
     *
     * @return a listener that fails on every call
     */


    @Bean
    public IncidentListener failingListener() {
        return (before, after) -> {
            throw new IllegalStateException("Test listener failure");
        };
    }

    /**
     * Reads one seed file from the test classpath.
     *
     * @param json JSON mapper
     * @param file the file name, such as teams.json
     * @param type target array type
     * @param <T>  element type
     * @return parsed fixture elements
     * @throws UncheckedIOException when the seed file cannot be read
     */


    private static <T> T[] readArray
    (
        JsonMapper json,
        String file,
        Class<T[]> type
    ) {
        try
        {
            String text = new ClassPathResource(SEED_FOLDER + file).getContentAsString(StandardCharsets.UTF_8);
            return json.readValue(text, type);
        }
        catch (IOException e)
        {
            throw new UncheckedIOException(e);
        }
    }
}