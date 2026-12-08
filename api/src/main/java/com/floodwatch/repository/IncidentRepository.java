/*
 * File:    IncidentRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores incidents in the incidents table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Incident;


/**
 * Stores Incident records in the incidents table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class IncidentRepository extends SupabaseRepository<Incident> {


    private static final String TABLE_NAME = "incidents";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public IncidentRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Incident.class);
    }
}