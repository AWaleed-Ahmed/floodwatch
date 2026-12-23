/*
 * File:    ProgressRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Body of PATCH /api/incidents/{id}/progress.
 */


package com.floodwatch.controller;

import com.floodwatch.model.ResponseProgress;
import jakarta.validation.constraints.NotNull;


/**
 * Body of the field progress endpoint. The version is required, so a report always names the version it was based on.
 *
 * @param progress the step the team has reached
 * @param version  the version the caller last read
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record ProgressRequest
(
    @NotNull ResponseProgress progress,
    @NotNull Long version
) {


}