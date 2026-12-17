/*
 * File:    DemoWeekEmailRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Body of POST /api/admin/alerts/demo-week-email.
 */


package com.floodwatch.controller;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;


/**
 * The area for the 7-day demo email. The recipient is fixed on the server.
 *
 * @param areaId id of the area, at most 64 characters
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record DemoWeekEmailRequest
(
    @NotBlank @Size(max = 64) String areaId
) {


}