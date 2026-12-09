/*
 * File:    OpenMeteoFloodAdapterTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests the GloFAS forecast adapter request and response without network access.
 */


package com.floodwatch.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.floodwatch.config.AppProperties;
import com.floodwatch.model.Area;
import com.floodwatch.model.DataStatus;
import com.floodwatch.model.ForecastSeries;
import com.floodwatch.support.MutableClock;
import java.time.Instant;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;


/**
 * Verifies forecast adapter requests and responses without network access.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class OpenMeteoFloodAdapterTest {


    private static final String FLOOD_URL = "https://flood.test/v1/flood";
    private static final Area AREA = new Area("i-9", "I-9", 33.6575, 73.0556, "Nullah Lai");

    private MockRestServiceServer server;
    private OpenMeteoFloodAdapter adapter;
    private AppProperties props;
    private MutableClock clock;

    /**
     * Initializes the mocked API client and forecast adapter.
     */


    @BeforeEach
    void setUp() {
        props = new AppProperties(
                new AppProperties.OpenMeteo("weather", FLOOD_URL, "archive", "elevation"),
                new AppProperties.Http("test", 1000),
                new AppProperties.Cache(30),
                new AppProperties.Alerts(10, 6, false, 30, 10),
                new AppProperties.Storage("", ""),
                new AppProperties.Cors(List.of()),
                new AppProperties.Support(null),
                new AppProperties.Auth(""),
                null);
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        RestClient client = builder.build();
        clock = new MutableClock(Instant.parse("2026-12-01T12:00:00Z"));
        adapter = new OpenMeteoFloodAdapter(client, JsonMapper.builder().build(), new JsonValidator(clock), clock, props);
    }

    /**
     * Confirms the seven-day local forecast requests eight UTC days.
     */


    @Test
    void requestsEightUtcDaysForSevenPakistanTimeRiskDays() {
        server.expect(requestTo(Matchers.allOf(
                Matchers.containsString("daily=river_discharge"),
                Matchers.containsString("forecast_days=8"),
                Matchers.containsString("latitude=33.6575"))))
                .andRespond(withSuccess(
                        "{\"daily\":{\"time\":[\"2026-12-01\",\"2026-12-02\"],"
                        + "\"river_discharge\":[12.5,13.0]}}",
                        MediaType.APPLICATION_JSON));

        ForecastSeries series = adapter.dailyDischarge(AREA);

        server.verify();
        assertEquals(DataStatus.LIVE, series.status());
        assertEquals(2, series.points().size());
        assertEquals(12.5, series.points().get(0).value());
    }

    /**
     * Confirms unverified area flow is neither requested nor served from cache.
     */


    @Test
    void cachingProxyDoesNotRequestOrServeUnverifiedRiverFlow() {
        CachingRiverProxy proxy = new CachingRiverProxy(adapter, new SampleDataProvider(clock), props, clock);
        Area experimental = new Area("town-i", "Town I", 34.0, 71.5, "Unverified river", "Peshawar", true);

        ForecastSeries series = proxy.dailyDischarge(experimental);

        assertEquals(DataStatus.UNAVAILABLE, series.status());
        assertEquals(List.of(), series.points());
        server.verify();
    }
}