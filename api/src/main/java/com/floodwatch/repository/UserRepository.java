/*
 * File:    UserRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Stores user accounts in the Supabase users table.
 */


package com.floodwatch.repository;

import com.floodwatch.model.UserAccount;


/**
 * Stores UserAccount rows in the users table.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@org.springframework.stereotype.Repository
public class UserRepository extends SupabaseRepository<UserAccount> {


    private static final String TABLE_NAME = "users";
    private static final String ID_COLUMN = "id";

    /**
     * Creates the repository.
     *
     * @param storage table persistence backend
     */


    public UserRepository
    (
        TableStorage storage
    ) {
        super(storage, TABLE_NAME, ID_COLUMN, UserAccount.class);
    }
}