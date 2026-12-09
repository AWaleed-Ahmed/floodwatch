/*
 * File:    TeamService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lists the rescue teams that incidents can be assigned to.
 */


package com.floodwatch.service.incidents;

import com.floodwatch.controller.CreateTeamRequest;
import com.floodwatch.model.IncidentStatus;
import com.floodwatch.model.Team;
import com.floodwatch.repository.IncidentRepository;
import com.floodwatch.repository.TeamRepository;
import com.floodwatch.repository.VolunteerRepository;
import com.floodwatch.service.ConflictException;
import com.floodwatch.service.NotFoundException;
import com.floodwatch.service.TextValidation;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;


/**
 * Lists, creates and deletes rescue teams.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class TeamService {


    private final TeamRepository teams;
    private final IncidentRepository incidents;
    private final VolunteerRepository volunteers;

    /**
     * Creates the service.
     *
     * @param teams      team storage
     * @param incidents  incident storage, used to guard team deletion
     * @param volunteers volunteer storage, used to guard team deletion
     */


    public TeamService
    (
        TeamRepository teams,
        IncidentRepository incidents,
        VolunteerRepository volunteers
    ) {
        this.teams = teams;
        this.incidents = incidents;
        this.volunteers = volunteers;
    }

    /**
     * Returns every rescue team.
     *
     * @return all teams
     */


    public List<Team> list() {
        return teams.findAll();
    }

    /**
     * Creates a new rescue team with a unique name.
     *
     * @param body validated team details
     * @return the saved team
     * @throws ConflictException when a team with the same name already exists
     */


    public synchronized Team create
    (
        CreateTeamRequest body
    ) {
        String name = body.name().trim();
        TextValidation.requireMeaningful(name, "team name", false);
        boolean duplicate = teams.findAll().stream()
                .anyMatch(existing -> existing.name().trim().toLowerCase(Locale.ROOT)
                        .equals(name.toLowerCase(Locale.ROOT)));
        if (duplicate)
        {
            throw new ConflictException("A response team with this name already exists.");
        }
        String id = "team-" + UUID.randomUUID().toString().substring(0, 8);
        return teams.save(new Team(id, name, body.memberCount()));
    }

    /**
     * Deletes a rescue team that is not assigned to any active incident or volunteer.
     *
     * @param id id of the team
     * @throws NotFoundException when no team with that id exists
     * @throws ConflictException when an assigned incident or volunteer still uses the team
     */


    public synchronized void delete
    (
        String id
    ) {
        teams.findById(id).orElseThrow(() -> new NotFoundException("Unknown response team: " + id));
        boolean usedByIncident = incidents.findAll().stream()
                .anyMatch(incident -> incident.status() == IncidentStatus.ASSIGNED
                        && id.equals(incident.assignedTeamId()));
        boolean usedByVolunteer = volunteers.findAll().stream()
                .anyMatch(volunteer -> id.equals(volunteer.teamId()));
        if (usedByIncident || usedByVolunteer)
        {
            throw new ConflictException("This response team is still assigned to an incident or volunteer.");
        }
        teams.delete(id);
    }
}