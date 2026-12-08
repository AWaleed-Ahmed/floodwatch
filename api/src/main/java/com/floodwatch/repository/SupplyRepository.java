/*
 * File:    SupplyRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores relief supplies in the supplies table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Supply;


/**
 * Stores Supply records in the supplies table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class SupplyRepository extends SupabaseRepository<Supply> {


    private static final String TABLE_NAME = "supplies";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public SupplyRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Supply.class);
    }
}