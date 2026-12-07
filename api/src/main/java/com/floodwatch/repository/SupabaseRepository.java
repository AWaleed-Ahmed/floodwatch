/*
 * File:    SupabaseRepository.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Shared Supabase table repository logic reused by every entity.
 */


package com.floodwatch.repository;

import java.util.List;
import java.util.Optional;


/**
 * Shared table-backed repository base class. Delegates reads and writes
 * directly to TableStorage so services stay decoupled from PostgreSQL and PostgREST details.
 *
 * @param <T> entity type stored in the table
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public abstract class SupabaseRepository<T> implements Repository<T, String> {


    private final TableStorage storage;
    private final String tableName;
    private final String idColumn;
    private final Class<T> type;

    /**
     * Creates a repository backed by one database table.
     *
     * @param storage   table persistence backend
     * @param tableName PostgreSQL table name
     * @param idColumn  primary key column name
     * @param type      entity class
     */


    protected SupabaseRepository
    (
        TableStorage storage,
        String tableName, String idColumn,
        Class<T> type
    ) {
        this.storage = storage;
        this.tableName = tableName;
        this.idColumn = idColumn;
        this.type = type;
    }

    /**
     * Returns the database table name behind this repository.
     *
     * @return table name
     */


    public String tableName() {
        return tableName;
    }

    /**
     * Returns every row in the table.
     *
     * @return unmodifiable list of all entities
     */


    @Override
    public List<T> findAll() {
        return storage.findAll(tableName, type);
    }

    /**
     * Finds one entity by primary key.
     *
     * @param id primary key value
     * @return matching entity, or empty when missing
     */


    @Override
    public Optional<T> findById
    (
        String id
    ) {
        return storage.findById(tableName, idColumn, id, type);
    }

    /**
     * Inserts or updates one entity in the table.
     *
     * @param item entity to save
     * @return the saved entity
     */


    @Override
    public T save
    (
        T item
    ) {
        storage.upsert(tableName, idColumn, item);
        return item;
    }

    /**
     * Removes the row matching the given id, if it exists.
     *
     * @param id primary key value
     */


    @Override
    public void delete
    (
        String id
    ) {
        storage.delete(tableName, idColumn, id);
    }
}