/*
 * File:    AllocationRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores allocation records in the allocations table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Allocation;


/**
 * Stores Allocation records in the allocations table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class AllocationRepository extends SupabaseRepository<Allocation> {


    private static final String TABLE_NAME = "allocations";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public AllocationRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Allocation.class);
    }
}