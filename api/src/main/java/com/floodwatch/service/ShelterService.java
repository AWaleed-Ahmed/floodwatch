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
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;


/**
 * Filters shelters by area or city and sorts them by straight-line distance, so
 * the nearest shelter comes first. The distance is measured from the caller's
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
        return sheltersFor(areaId, latitude, longitude, null);
    }

    /**
     * Returns shelters belonging to a selected city, or all cities when none is given.
     * An area filter, when also supplied, narrows the city results to that area.
     *
     * @param areaId    optional area id
     * @param latitude  optional caller latitude
     * @param longitude optional caller longitude
     * @param city      optional city name
     * @return matching shelters, sorted by distance when a reference point is known
     */


    public List<Shelter> sheltersFor
    (
        String areaId,
        Double latitude, Double longitude,
        String city
    ) {
        boolean allAreas = areaId == null || areaId.isBlank();
        boolean allCities = city == null || city.isBlank();
        Map<String, Area> areaById = areas.findAll().stream()
                .collect(Collectors.toMap(area -> area.id(), Function.identity(), (first, ignored) -> first));
        List<Shelter> matching = shelters.findAll().stream()
                .filter(shelter -> allAreas || shelter.areaId().equals(areaId))
                .filter(shelter -> allCities || cityMatches(areaById.get(shelter.areaId()), city))
                .toList();
        Optional<double[]> origin = referencePoint(allAreas ? null : areaId, latitude, longitude);
        if (origin.isEmpty())
        {
            return matching;
        }
        double[] point = origin.get();
        return matching.stream()
                .sorted(Comparator.comparingDouble((Shelter shelter) -> GeoDistance.kilometres(point[0], point[1], shelter.latitude(), shelter.longitude()))
                        .thenComparing(shelter -> shelter.name()))
                .toList();
    }

    /**
     * Checks whether an area's city matches the city selected by the user.
     *
     * @param area the shelter's area, or null when it is unavailable
     * @param selectedCity selected city name
     * @return true when the area belongs to the selected city
     */


    private boolean cityMatches
    (
        Area area,
        String selectedCity
    ) {
        String shelterCity = area == null || area.city() == null || area.city().isBlank()
                ? "Islamabad"
                : area.city();
        return shelterCity.trim().toLowerCase(Locale.ROOT)
                .equals(selectedCity.trim().toLowerCase(Locale.ROOT));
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