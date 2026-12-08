/*
 * File:    ReliefTestConfig.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Test wiring for relief: in-memory table storage seeded from test-data and a fixed clock.
 */


package com.floodwatch.service.relief;

import com.floodwatch.model.Supply;
import com.floodwatch.model.Team;
import com.floodwatch.model.Volunteer;
import com.floodwatch.support.MutableClock;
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
 * Gives relief tests their own in-memory copy of the seed data, so writes never reach test-data on disk.
 * The clock is fixed and only moves when a test moves it.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@TestConfiguration
public class ReliefTestConfig {


    private static final String SEED_FOLDER = "test-data/";
    private static final Instant START = Instant.parse("2026-09-01T06:00:00Z");

    /**
     * Creates in-memory table storage holding a copy of the seed fixtures, which tests can make fail on chosen writes.
     *
     * @return storage that keeps every table in memory
     */


    @Bean
    @Primary
    public FailingTableStorage reliefInMemoryStorage() {
        FailingTableStorage storage = new FailingTableStorage();
        JsonMapper json = JsonMapper.builder().build();
        for (Team team : readArray(json, "teams.json", Team[].class))
        {
            storage.upsert("teams", "id", team);
        }
        for (Supply supply : readArray(json, "supplies.json", Supply[].class))
        {
            storage.upsert("supplies", "id", supply);
        }
        for (Volunteer volunteer : readArray(json, "volunteers.json", Volunteer[].class))
        {
            storage.upsert("volunteers", "id", volunteer);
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
    public MutableClock reliefClock() {
        return new MutableClock(START);
    }

    /**
     * Reads one seed file from the test classpath.
     *
     * @param json JSON mapper
     * @param file the file name, such as supplies.json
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