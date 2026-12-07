/*
 * File:    Area.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: A place residents can select; stored in the areas table in Supabase PostgreSQL.
 */


package com.floodwatch.model;


/**
 * A place residents can select, such as a town on a monitored river.
 *
 * @param id        unique area id used in URLs
 * @param name      display name of the area
 * @param latitude  latitude of the area centre
 * @param longitude longitude of the area centre
 * @param riverName    name of the river or modeled grid near the area
 * @param city         city or district used to group areas, or null for the default region
 * @param experimental whether the area is part of the uncalibrated city expansion, or null for older records
 * @param highSusceptibilitySharePct approximate share of the mapped area in high/very-high susceptibility classes
 * @param riverFlowVerified whether its GloFAS river mapping has been verified
 * @param riverFlowLatitude optional GloFAS lookup latitude when its grid cell differs from the area centre
 * @param riverFlowLongitude optional GloFAS lookup longitude when its grid cell differs from the area centre
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record Area
(
    String id, String name,
    double latitude, double longitude,
    String riverName, String city,
    Boolean experimental,
    Double highSusceptibilitySharePct,
    Boolean riverFlowVerified,
    Double riverFlowLatitude, Double riverFlowLongitude
) {


    /** Keeps the previous complete constructor shape for records without a separate GloFAS cell. */


    public Area(
        String id, String name,
        double latitude, double longitude,
        String riverName, String city,
        Boolean experimental,
        Double highSusceptibilitySharePct,
        Boolean riverFlowVerified
    ) {
        this(id, name, latitude, longitude, riverName, city, experimental,
                highSusceptibilitySharePct, riverFlowVerified, null, null);
    }

    /**
     * Keeps the earlier constructor shape for records without a river-mapping override.
     */


    public Area(
        String id, String name,
        double latitude, double longitude,
        String riverName, String city,
        Boolean experimental,
        Double highSusceptibilitySharePct
    ) {
        this(id, name, latitude, longitude, riverName, city, experimental,
                highSusceptibilitySharePct, null, null, null);
    }

    /**
     * Creates a standard area without pilot metadata.
     *
     * @param id        unique area id used in URLs
     * @param name      display name of the area
     * @param latitude  latitude of the area centre
     * @param longitude longitude of the area centre
     * @param riverName name of the river that flows through the area
     */


    public Area
    (
        String id, String name,
        double latitude, double longitude,
        String riverName, String city,
        Boolean experimental
    ) {
        this(id, name, latitude, longitude, riverName, city, experimental, null, null, null, null);
    }

    /**
     * Creates a standard area without pilot or susceptibility metadata.
     *
     * @param id        unique area id used in URLs
     * @param name      display name of the area
     * @param latitude  latitude of the area centre
     * @param longitude longitude of the area centre
     * @param riverName name of the river that flows through the area
     */


    public Area
    (
        String id, String name,
        double latitude, double longitude,
        String riverName
    ) {
        this(id, name, latitude, longitude, riverName, null, false, null, true, null, null);
    }

    /**
     * Resolves the verification state for legacy records: experimental areas remain unverified unless explicitly approved.
     *
     * @return true only when the river mapping is explicitly verified or belongs to a legacy non-experimental area
     */


    public boolean hasVerifiedRiverFlow() {
        return riverFlowVerified != null ? riverFlowVerified : !Boolean.TRUE.equals(experimental);
    }

    public double flowLatitude() {
        return riverFlowLatitude != null ? riverFlowLatitude : latitude;
    }

    public double flowLongitude() {
        return riverFlowLongitude != null ? riverFlowLongitude : longitude;
    }

}