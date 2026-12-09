/*
 * File:    OpenMeteoWeatherAdapterTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Tests the weather forecast adapter against stubbed HTTP responses, with no network.
 */


package com.floodwatch.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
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
 * Calls the weather adapter through a mocked HTTP server to verify request parameters, temperature and weather codes.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class OpenMeteoWeatherAdapterTest {


    private static final String FORECAST_URL = "https://weather.test/v1/forecast";
    private static final Area AREA = new Area("i-9", "I-9", 33.6575, 73.0556, "Nullah Lai");

    private MockRestServiceServer server;
    private OpenMeteoWeatherAdapter adapter;

    /**
     * Builds the adapter on a RestClient that talks to a mock server.
     */


    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                new AppProperties.OpenMeteo(FORECAST_URL, "flood", "archive", "elevation"),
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
        MutableClock clock = new MutableClock(Instant.parse("2026-12-01T12:00:00Z"));
        adapter = new OpenMeteoWeatherAdapter(client, JsonMapper.builder().build(), new JsonValidator(clock), clock, props);
    }

    /**
     * Reads precipitation, rain probability, temperature and WMO weather code from the hourly forecast.
     */


    @Test
    void readsRainTemperatureAndWeatherCode() {
        server.expect(requestTo(Matchers.allOf(
                Matchers.containsString("hourly=precipitation,precipitation_probability,temperature_2m,weather_code"),
                Matchers.containsString("forecast_days=8"),
                Matchers.containsString("latitude=33.6575"))))
                .andRespond(withSuccess(
                        "{\"hourly\":{\"time\":[\"2026-12-01T12:00\",\"2026-12-01T13:00\"],"
                        + "\"precipitation\":[1.4,0.0],\"precipitation_probability\":[65,null],"
                        + "\"temperature_2m\":[24.2,null],\"weather_code\":[61,3]}}",
                        MediaType.APPLICATION_JSON));

        ForecastSeries series = adapter.hourlyRain(AREA);
        server.verify();
        assertEquals(DataStatus.LIVE, series.status());
        assertEquals(2, series.points().size());
        assertEquals(1.4, series.points().get(0).value());
        assertEquals(65, series.points().get(0).probability());
        assertEquals(24.2, series.points().get(0).temperatureC());
        assertEquals(61, series.points().get(0).weatherCode());
        assertNull(series.points().get(1).probability());
        assertNull(series.points().get(1).temperatureC());
        assertEquals(3, series.points().get(1).weatherCode());
    }

    /**
     * Leaves temperature and weather code null when omitted by the upstream response.
     */


    @Test
    void leavesTemperatureAndCodeNullWhenOmitted() {
        server.expect(requestTo(Matchers.containsString(FORECAST_URL)))
                .andRespond(withSuccess(
                        "{\"hourly\":{\"time\":[\"2026-12-01T12:00\"],"
                        + "\"precipitation\":[0.0],\"precipitation_probability\":[10]}}",
                        MediaType.APPLICATION_JSON));

        ForecastSeries series = adapter.hourlyRain(AREA);
        assertEquals(1, series.points().size());
        assertNull(series.points().get(0).temperatureC());
        assertNull(series.points().get(0).weatherCode());
    }

    /**
     * Rejects HTTP errors as ExternalDataException so the caching proxy can serve cached or sample data.
     */


    @Test
    void serverErrorBecomesExternalDataException() {
        server.expect(requestTo(Matchers.containsString(FORECAST_URL)))
                .andRespond(withServerError());
        assertThrows(ExternalDataException.class, () -> adapter.hourlyRain(AREA));
    }
}