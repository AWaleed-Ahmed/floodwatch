/*
 * File:    TeamController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: REST endpoint that lists the rescue teams incidents can be assigned to.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Role;
import com.floodwatch.model.Team;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.incidents.TeamService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;


/**
 * Lists rescue teams for responders, coordinators and admins.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/teams")
public class TeamController {


    private final TeamService teams;

    /**
     * Creates the controller.
     *
     * @param teams the team service
     */


    public TeamController
    (
        TeamService teams
    ) {
        this.teams = teams;
    }

    /**
     * Returns every rescue team.
     *
     * @return all teams
     */


    @GetMapping
    @RequiresRole({Role.RESPONDER, Role.COORDINATOR, Role.ADMIN})
    public List<Team> list() {
        return teams.list();
    }

    /**
     * Creates a new rescue team.
     *
     * @param body validated team fields
     * @return HTTP 201 with the saved team
     */


    @PostMapping
    @RequiresRole({Role.COORDINATOR, Role.ADMIN})
    public ResponseEntity<Team> create
    (
        @Valid @RequestBody CreateTeamRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(teams.create(body));
    }

    /**
     * Deletes a rescue team that is no longer in use.
     *
     * @param id id of the team
     */


    @DeleteMapping("/{id}")
    @RequiresRole({Role.COORDINATOR, Role.ADMIN})
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete
    (
        @PathVariable String id
    ) {
        teams.delete(id);
    }
}