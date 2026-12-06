/*
 * File:    ShelterController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: REST endpoint for Feature 4, the shelter map.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Shelter;
import com.floodwatch.service.ShelterService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;


/**
 * Feature 4: Emergency Info and Shelter Map (UC-04, SD-04).
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/shelters")
public class ShelterController {


    private final ShelterService shelters;

    /**
     * Creates the controller.
     *
     * @param shelters the shelter service
     */


    public ShelterController
    (
        ShelterService shelters
    ) {
        this.shelters = shelters;
    }

    /**
     * Returns shelters for the requested city and area, nearest first. The
     * distance is measured from lat/lon when given, otherwise from the area centre.
     *
     * @param areaId optional area id
     * @param lat    optional latitude of the caller, sent together with lon
     * @param lon    optional longitude of the caller, sent together with lat
     * @param city   optional city name; when present, only that city's shelters are returned
     * @return the matching shelters
     */


    @GetMapping
    public List<Shelter> list
    (
        @RequestParam(required = false) String areaId,
        @RequestParam(required = false) Double lat, @RequestParam(required = false) Double lon,
        @RequestParam(required = false) String city
    ) {
        return shelters.sheltersFor(areaId, lat, lon, city);
    }
}
