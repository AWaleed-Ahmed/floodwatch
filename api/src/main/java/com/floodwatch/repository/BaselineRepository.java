/*
 * File:    BaselineRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores monsoon river baselines in the baselines table, one per area.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Baseline;


/**
 * Stores Baseline records in the baselines table, keyed by area id.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class BaselineRepository extends SupabaseRepository<Baseline> {


    private static final String TABLE_NAME = "baselines";
    private static final String ID_COLUMN = "area_id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public BaselineRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Baseline.class);
    }
}