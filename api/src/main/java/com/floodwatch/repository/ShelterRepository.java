/*
 * File:    ShelterRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores emergency shelters in the shelters table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Shelter;


/**
 * Stores Shelter records in the shelters table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class ShelterRepository extends SupabaseRepository<Shelter> {


    private static final String TABLE_NAME = "shelters";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public ShelterRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Shelter.class);
    }
}