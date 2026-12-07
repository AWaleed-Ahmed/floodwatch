/*
 * File:    TeamRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores rescue teams in the teams table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Team;


/**
 * Stores Team records in the teams table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class TeamRepository extends SupabaseRepository<Team> {


    private static final String TABLE_NAME = "teams";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public TeamRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Team.class);
    }
}