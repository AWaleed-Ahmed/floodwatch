/*
 * File:    GeoDistance.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Straight-line distance between two points on the Earth, used to sort shelters by distance.
 */


package com.floodwatch.service;


/**
 * Great-circle (haversine) distance in kilometres. It ignores roads, so it is
 * only used to order shelters, never as a travel distance.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public final class GeoDistance {


    private static final double EARTH_RADIUS_KM = 6371.0;

    /**
     * Not meant to be created; the method is static.
     */


    private GeoDistance() {
    }

    /**
     * Returns the straight-line distance between two points.
     *
     * @param fromLatitude  latitude of the first point, in degrees
     * @param fromLongitude longitude of the first point, in degrees
     * @param toLatitude    latitude of the second point, in degrees
     * @param toLongitude   longitude of the second point, in degrees
     * @return the distance in kilometres
     */


    public static double kilometres
    (
        double fromLatitude, double fromLongitude, double toLatitude, double toLongitude
    ) {
        double latitudeChange = Math.toRadians(toLatitude - fromLatitude);
        double longitudeChange = Math.toRadians(toLongitude - fromLongitude);
        double a = Math.pow(Math.sin(latitudeChange / 2), 2)
                + Math.cos(Math.toRadians(fromLatitude)) * Math.cos(Math.toRadians(toLatitude))
                * Math.pow(Math.sin(longitudeChange / 2), 2);
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1.0, Math.sqrt(a)));
    }
}