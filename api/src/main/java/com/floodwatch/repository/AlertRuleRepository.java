/*
 * File:    AlertRuleRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores the administrator's alert rules in the alert_rules table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.AlertRule;


/**
 * Stores AlertRule records in the alert_rules table. The area id is the primary key.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class AlertRuleRepository extends SupabaseRepository<AlertRule> {


    private static final String TABLE_NAME = "alert_rules";
    private static final String ID_COLUMN = "area_id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public AlertRuleRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, AlertRule.class);
    }
}