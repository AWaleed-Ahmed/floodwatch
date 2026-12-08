/*
 * File:    VolunteerRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores volunteer records in the volunteers table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Volunteer;


/**
 * Stores Volunteer records in the volunteers table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class VolunteerRepository extends SupabaseRepository<Volunteer> {


    private static final String TABLE_NAME = "volunteers";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public VolunteerRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Volunteer.class);
    }
}