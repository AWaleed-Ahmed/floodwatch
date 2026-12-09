/*
 * File:    CreateTeamRequest.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Validated body for POST /api/teams.
 */


package com.floodwatch.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;


/**
 * Details sent by a coordinator or administrator to create a response team.
 *
 * @param name        display name of the team
 * @param memberCount number of people in the team
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public record CreateTeamRequest
(
    @NotBlank @Size(min = 2) @Size(max = 100) String name,
    @NotNull @Min(1) @Max(500) Integer memberCount
) {


}