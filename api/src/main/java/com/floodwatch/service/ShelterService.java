/*
 * File:    ShelterService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lists the shelters of an area, nearest first.
 */


package com.floodwatch.service;

import com.floodwatch.model.Area;
import com.floodwatch.model.IncidentLimits;
import com.floodwatch.model.Shelter;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.ShelterRepository;
import com.floodwatch.service.admin.AdminValidation;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;


/**
 * Filters shelters by area and sorts them by straight-line distance, so the
 * nearest shelter comes first. The distance is measured from the caller's own
 * position when it is given, otherwise from the centre of the chosen area.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class ShelterService {


    private final ShelterRepository shelters;
    private final AreaRepository areas;

    /**
     * Creates the service.
     *
     * @param shelters shelter storage
     * @param areas    area storage, used for the centre of an area
     */


    public ShelterService
    (
        ShelterRepository shelters,
        AreaRepository areas
    ) {
        this.shelters = shelters;
        this.areas = areas;
    }

    /**
     * Returns the shelters of one area, or all shelters when no area is given,
     * in stored order.
     *
     * @param areaId id of the area, or null or blank for all areas
     * @return the matching shelters
     */


    public List<Shelter> sheltersFor
    (
        String areaId
    ) {
        return sheltersFor(areaId, null, null);
    }

    /**
     * Returns the shelters of one area (or all areas), nearest first.
     *
     * @param areaId    id of the area, or null or blank for all areas
     * @param latitude  the caller's latitude, or null to measure from the area centre
     * @param longitude the caller's longitude, or null to measure from the area centre
     * @return the matching shelters, sorted by distance when a reference point is known
     * @throws BadRequestException when only one coordinate is given or the point is outside Pakistan
     */


    public List<Shelter> sheltersFor
    (
        String areaId,
        Double latitude, Double longitude
    ) {
        boolean allAreas = areaId == null || areaId.isBlank();
        List<Shelter> matching = shelters.findAll().stream()
                .filter(shelter -> allAreas || shelter.areaId().equals(areaId))
                .toList();
        Optional<double[]> origin = referencePoint(allAreas ? null : areaId, latitude, longitude);
        if (origin.isEmpty())
        {
            return matching;
        }
        double[] point = origin.get();
        return matching.stream()
                .sorted(Comparator.comparingDouble((Shelter shelter) -> GeoDistance.kilometres(point[0], point[1], shelter.latitude(), shelter.longitude()))
                        .thenComparing(Shelter::name))
                .toList();
    }

    /**
     * Chooses the point to measure from: the caller's position, or else the area centre.
     *
     * @param areaId    id of the area, or null when none was chosen
     * @param latitude  the caller's latitude, or null
     * @param longitude the caller's longitude, or null
     * @return the point as {latitude, longitude}, or empty when there is none
     * @throws BadRequestException when only one coordinate is given or the point is outside Pakistan
     */


    private Optional<double[]> referencePoint
    (
        String areaId,
        Double latitude, Double longitude
    ) {
        if (latitude != null || longitude != null)
        {
            if (latitude == null || longitude == null)
            {
                throw new BadRequestException("Send both lat and lon, or neither.");
            }
            double lat = AdminValidation.coordinate(latitude, "lat", IncidentLimits.LATITUDE_MIN, IncidentLimits.LATITUDE_MAX);
            double lon = AdminValidation.coordinate(longitude, "lon", IncidentLimits.LONGITUDE_MIN, IncidentLimits.LONGITUDE_MAX);
            return Optional.of(new double[] {lat, lon});
        }
        if (areaId == null)
        {
            return Optional.empty();
        }
        return areas.findById(areaId).map((Area area) -> new double[] {area.latitude(), area.longitude()});
    }
}