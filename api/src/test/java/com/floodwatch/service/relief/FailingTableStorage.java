/*
 * File:    FailingTableStorage.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: In-memory TableStorage that can be told to fail chosen writes, to test undo paths.
 */


package com.floodwatch.service.relief;

import com.floodwatch.repository.InMemoryTableStorage;
import com.floodwatch.repository.TableStorage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;


/**
 * Keeps tables in memory and fails the writes it is told to fail. Write numbers count from the moment
 * failWrites is called: 1 is the next write, 2 is the one after it, and so on.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


public class FailingTableStorage implements TableStorage {


    private final InMemoryTableStorage delegate = new InMemoryTableStorage();
    private final Set<Integer> failingWrites = new HashSet<>();
    private int writesSinceArm;

    /**
     * Makes the given writes fail, counting from now.
     *
     * @param ordinals the write numbers to fail, 1 meaning the next write
     */


    public synchronized void failWrites
    (
        int... ordinals
    ) {
        failingWrites.clear();
        for (int ordinal : ordinals)
        {
            failingWrites.add(ordinal);
        }
        writesSinceArm = 0;
    }

    /**
     * Stops failing writes.
     */


    public synchronized void disarm() {
        failingWrites.clear();
        writesSinceArm = 0;
    }

    /**
     * Reads every row from the named table in memory.
     *
     * @param table table name
     * @param type  entity class
     * @param <T>   entity type
     * @return stored rows
     */


    @Override
    public synchronized <T> List<T> findAll
    (
        String table,
        Class<T> type
    ) {
        return delegate.findAll(table, type);
    }

    /**
     * Reads one row by primary key from memory.
     *
     * @param table    table name
     * @param idColumn primary key column
     * @param id       primary key value
     * @param type     entity class
     * @param <T>      entity type
     * @return matching row, or empty
     */


    @Override
    public synchronized <T> Optional<T> findById
    (
        String table, String idColumn, String id,
        Class<T> type
    ) {
        return delegate.findById(table, idColumn, id, type);
    }

    /**
     * Stores one row in memory, or fails if this write ordinal was armed to fail.
     *
     * @param table    table name
     * @param idColumn primary key column
     * @param item     entity to store
     * @throws UncheckedIOException when this write was chosen to fail
     */


    @Override
    public synchronized void upsert
    (
        String table, String idColumn,
        Object item
    ) {
        writesSinceArm++;
        if (failingWrites.contains(writesSinceArm))
        {
            throw new UncheckedIOException(new IOException("Injected write failure for " + table));
        }
        delegate.upsert(table, idColumn, item);
    }

    /**
     * Deletes one row from memory, or fails if this write ordinal was armed to fail.
     *
     * @param table    table name
     * @param idColumn primary key column
     * @param id       primary key value
     * @throws UncheckedIOException when this write was chosen to fail
     */


    @Override
    public synchronized void delete
    (
        String table, String idColumn, String id
    ) {
        writesSinceArm++;
        if (failingWrites.contains(writesSinceArm))
        {
            throw new UncheckedIOException(new IOException("Injected delete failure for " + table));
        }
        delegate.delete(table, idColumn, id);
    }

    /**
     * Describes this storage for test output.
     *
     * @return short description
     */


    @Override
    public String describe() {
        return "failing in-memory table storage";
    }
}