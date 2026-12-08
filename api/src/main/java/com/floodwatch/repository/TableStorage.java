/*
 * File:    TableStorage.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Abstraction over relational table persistence for FloodWatch entities.
 */


package com.floodwatch.repository;

import java.util.List;
import java.util.Optional;


/**
 * Persistence contract for FloodWatch tables, backed by Supabase PostgreSQL in
 * production and an in-memory store in tests.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public interface TableStorage {


    /**
     * Reads every row from a table.
     *
     * @param table table name
     * @param type  entity class
     * @param <T>   entity type
     * @return all rows in the table
     */


    <T> List<T> findAll
    (
        String table,
        Class<T> type
    );

    /**
     * Reads a single row by its primary key column.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param id       primary key value
     * @param type     entity class
     * @param <T>      entity type
     * @return the matching entity, or empty when missing
     */


    <T> Optional<T> findById
    (
        String table, String idColumn, String id,
        Class<T> type
    );

    /**
     * Inserts a new row or updates the existing row with the same primary key.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param item     entity to store
     */


    void upsert
    (
        String table, String idColumn,
        Object item
    );

    /**
     * Deletes the row matching the primary key if it exists.
     *
     * @param table    table name
     * @param idColumn primary key column name
     * @param id       primary key value
     */


    void delete
    (
        String table, String idColumn, String id
    );

    /**
     * Describes the active storage backend for startup logs and diagnostics.
     *
     * @return short human-readable description
     */


    String describe();
}