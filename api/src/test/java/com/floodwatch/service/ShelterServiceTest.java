/*
 * File:    ShelterServiceTest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Checks the shelter area filter and the nearest-first distance sort.
 */


package com.floodwatch.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import com.floodwatch.model.Area;
import com.floodwatch.model.Shelter;
import com.floodwatch.model.ShelterStatus;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.ShelterRepository;
import com.floodwatch.support.InMemoryJsonStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;


/**
 * Unit tests for ShelterService and GeoDistance (Table 20: area filter and distance sort).
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


class ShelterServiceTest {


    private ShelterService service;

    /**
     * Seeds two sectors. In G-11 the shelters are stored far-first, so a sorted
     * result must differ from the stored order.
     */


    @BeforeEach
    void setUp() {
        InMemoryJsonStorage storage = new InMemoryJsonStorage();
        JsonMapper json = JsonMapper.builder().build();
        AreaRepository areas = new AreaRepository(storage, json);
        areas.save(new Area("g-11", "G-11", 33.6687, 72.9987, "Soan River tributaries"));
        areas.save(new Area("f-6", "F-6", 33.7286, 73.0735, "Nullah Lai"));
        ShelterRepository shelters = new ShelterRepository(storage, json);
        shelters.save(shelter("far", "g-11", "Far Hall", 33.6900, 73.0200));
        shelters.save(shelter("near", "g-11", "Near School", 33.6690, 72.9990));
        shelters.save(shelter("mid", "g-11", "Middle Ground", 33.6750, 73.0050));
        shelters.save(shelter("f6", "f-6", "F-6 Centre", 33.7290, 73.0740));
        service = new ShelterService(shelters, areas);
    }

    /**
     * Builds an open sample shelter.
     *
     * @param id        shelter id
     * @param areaId    area the shelter belongs to
     * @param name      shelter name
     * @param latitude  latitude
     * @param longitude longitude
     * @return the shelter
     */


    private static Shelter shelter
    (
        String id, String areaId, String name,
        double latitude, double longitude
    ) {
        return new Shelter(id, areaId, name, latitude, longitude, ShelterStatus.OPEN, "Rescue 1122", 100, true, null);
    }

    /**
     * Only the chosen area's shelters are returned, nearest to the area centre first.
     */


    @Test
    void filtersByAreaAndSortsFromAreaCentre() {
        assertThat(service.sheltersFor("g-11", null, null)).extracting(Shelter::id).containsExactly("near", "mid", "far");
    }

    /**
     * The caller's own position takes priority over the area centre.
     */


    @Test
    void sortsFromCallerPositionWhenGiven() {
        assertThat(service.sheltersFor("g-11", 33.6900, 73.0200)).extracting(Shelter::id).containsExactly("far", "mid", "near");
    }

    /**
     * With no area and no position, every shelter comes back in stored order.
     */


    @Test
    void noAreaAndNoPositionKeepsStoredOrder() {
        assertThat(service.sheltersFor(null, null, null)).extracting(Shelter::id).containsExactly("far", "near", "mid", "f6");
        assertThat(service.sheltersFor("  ")).hasSize(4);
    }

    /**
     * With no area but a position, all shelters are sorted from that position.
     */


    @Test
    void allAreasSortedFromPosition() {
        assertThat(service.sheltersFor(null, 33.7286, 73.0735)).extracting(Shelter::id).first().isEqualTo("f6");
    }

    /**
     * An unknown area gives an empty list, not an error.
     */


    @Test
    void unknownAreaIsEmpty() {
        assertThat(service.sheltersFor("z-99", null, null)).isEmpty();
    }

    /**
     * Sending only one coordinate is refused.
     */


    @Test
    void halfAPositionIsRefused() {
        assertThatThrownBy(() -> service.sheltersFor("g-11", 33.67, null)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.sheltersFor("g-11", null, 73.0)).isInstanceOf(BadRequestException.class);
    }

    /**
     * A position outside Pakistan is refused.
     */


    @Test
    void positionOutsidePakistanIsRefused() {
        assertThatThrownBy(() -> service.sheltersFor("g-11", 51.5, -0.12)).isInstanceOf(BadRequestException.class);
    }

    /**
     * Shelters at the same distance are ordered by name, so the order is stable.
     */


    @Test
    void equalDistanceIsOrderedByName() {
        InMemoryJsonStorage storage = new InMemoryJsonStorage();
        JsonMapper json = JsonMapper.builder().build();
        AreaRepository areas = new AreaRepository(storage, json);
        areas.save(new Area("g-11", "G-11", 33.6687, 72.9987, "Soan River tributaries"));
        ShelterRepository shelters = new ShelterRepository(storage, json);
        shelters.save(shelter("b", "g-11", "Beta", 33.6787, 72.9987));
        shelters.save(shelter("a", "g-11", "Alpha", 33.6787, 72.9987));
        ShelterService tied = new ShelterService(shelters, areas);
        assertThat(tied.sheltersFor("g-11", null, null)).extracting(Shelter::name).containsExactly("Alpha", "Beta");
    }

    /**
     * One degree of latitude is about 111.2 km, and a point is 0 km from itself.
     */


    @Test
    void distanceMatchesKnownValues() {
        assertThat(GeoDistance.kilometres(33.0, 73.0, 34.0, 73.0)).isCloseTo(111.19, within(0.05));
        assertThat(GeoDistance.kilometres(33.6687, 72.9987, 33.6687, 72.9987)).isZero();
    }
}