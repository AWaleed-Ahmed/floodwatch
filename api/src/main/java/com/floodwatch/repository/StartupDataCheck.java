/*
 * File:    StartupDataCheck.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Checks every Supabase table repository at startup and logs readability.
 */


package com.floodwatch.repository;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;


/**
 * Reads every table once at startup. If the database cannot be reached at boot
 * time a warning is logged and the repository retries on the first request.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
public class StartupDataCheck implements ApplicationRunner {


    private static final Logger LOG = LoggerFactory.getLogger(StartupDataCheck.class);

    private final List<SupabaseRepository<?>> repositories;

    /**
     * Creates the check.
     *
     * @param repositories every table repository in the application
     */


    public StartupDataCheck
    (
        List<SupabaseRepository<?>> repositories
    ) {
        this.repositories = List.copyOf(repositories);
    }

    /**
     * Runs the check after the application has started.
     *
     * @param args application arguments, not used
     */


    @Override
    public void run
    (
        ApplicationArguments args
    ) {
        checkAll();
    }

    /**
     * Queries every repository once to confirm table access.
     *
     * @return how many tables were read successfully
     */


    int checkAll() {
        int readable = 0;
        for (SupabaseRepository<?> repository : repositories)
        {
            try
            {
                repository.findAll();
                readable++;
            }
            catch (RuntimeException e)
            {
                LOG.warn("Could not read table {} at startup ({}); it will be read again on first use.",
                        repository.tableName(), e.getMessage());
            }
        }
        LOG.info("Startup data check: {} of {} tables readable", readable, repositories.size());
        return readable;
    }
}