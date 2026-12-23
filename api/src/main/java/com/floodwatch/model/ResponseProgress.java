/*
 * File:    ResponseProgress.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Steps a response team reports while it is handling an assigned incident.
 */


package com.floodwatch.model;


/**
 * What the assigned team last reported from the field. These are notes on an ASSIGNED incident, not extra
 * incident states, so the life cycle stays OPEN, ASSIGNED, RESOLVED.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public enum ResponseProgress {


    ON_THE_WAY, ARRIVED;

    /**
     * Tells whether a team that last reported the given step may report this one. Steps only go forward,
     * and a team that forgot to report leaving may report its arrival directly.
     *
     * @param previous the last reported step, or null when nothing was reported yet
     * @return true when this step comes after the previous one
     */


    public boolean canFollow
    (
        ResponseProgress previous
    ) {
        return previous == null || compareTo(previous) > 0;
    }
}