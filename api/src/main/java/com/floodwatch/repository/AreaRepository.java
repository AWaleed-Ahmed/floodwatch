/*
 * File:    AreaRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores monitored areas in the areas table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Area;


/**
 * Stores Area records in the areas table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class AreaRepository extends SupabaseRepository<Area> {


    private static final String TABLE_NAME = "areas";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public AreaRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Area.class);
    }
}