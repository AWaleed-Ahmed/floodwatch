/*
 * File:    SubscriptionRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores resident area subscriptions in the subscriptions table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.Subscription;


/**
 * Stores Subscription records in the subscriptions table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class SubscriptionRepository extends SupabaseRepository<Subscription> {


    private static final String TABLE_NAME = "subscriptions";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public SubscriptionRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, Subscription.class);
    }
}