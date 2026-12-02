/*
 * File:    ForecastPoint.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: One value in a forecast series.
 */


package com.floodwatch.model;

import java.time.Instant;


/**
 * One value in a forecast series.
 *
 * @param time         time the value applies to, in UTC
 * @param value        rainfall in mm or discharge in m3/s; null when the source has no value
 * @param probability  rain probability in percent; null for discharge
 * @param temperatureC air temperature in degrees Celsius; null when unavailable
 * @param weatherCode  WMO weather interpretation code; null when unavailable
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record ForecastPoint
(
    Instant time,
    Double value,
    Integer probability,
    Double temperatureC,
    Integer weatherCode
) {


    /**
     * Creates a forecast point without temperature or weather code.
     *
     * @param time        time the value applies to, in UTC
     * @param value       rainfall in mm or discharge in m3/s; null when the source has no value
     * @param probability rain probability in percent; null for discharge
     */


    public ForecastPoint
    (
        Instant time,
        Double value,
        Integer probability
    ) {
        this(time, value, probability, null, null);
    }
}