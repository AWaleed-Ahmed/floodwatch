/*
 * File:    AlertRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores the alert inbox in the alerts table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Alert;


/**
 * Stores Alert records in the alerts table, the inbox every resident's alert list is read from.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class AlertRepository extends SupabaseRepository<Alert> {


    private static final String TABLE_NAME = "alerts";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public AlertRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Alert.class);
    }
}