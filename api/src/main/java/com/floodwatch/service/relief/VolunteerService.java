/*
 * File:    VolunteerService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lists and adds volunteers, with two views: full records for coordinators and phone-free views for responders.
 */


package com.floodwatch.service.relief;

import com.floodwatch.model.Team;
import com.floodwatch.model.Volunteer;
import com.floodwatch.model.VolunteerView;
import com.floodwatch.repository.TeamRepository;
import com.floodwatch.repository.VolunteerRepository;
import com.floodwatch.service.BadRequestException;
import com.floodwatch.service.TextValidation;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;


/**
 * Manages volunteers. The two read methods differ only in what they reveal: list returns the phone number and
 * views does not.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class VolunteerService {


    private static final String VOLUNTEER_ID_PREFIX = "vol-";

    private final VolunteerRepository volunteers;
    private final TeamRepository teams;

    /**
     * Creates the service.
     *
     * @param volunteers volunteer storage
     * @param teams      response team storage, updated when a volunteer joins a team
     */


    public VolunteerService
    (
        VolunteerRepository volunteers,
        TeamRepository teams
    ) {
        this.volunteers = volunteers;
        this.teams = teams;
    }

    /**
     * Lists every volunteer with the phone number. Only coordinators and admins may call this.
     *
     * @return all volunteers
     */


    public List<Volunteer> list() {
        return volunteers.findAll();
    }

    /**
     * Lists every volunteer without the phone number, for responders.
     *
     * @return the phone-free view of every volunteer
     */


    public List<VolunteerView> views() {
        return volunteers.findAll().stream()
                .map(volunteer -> new VolunteerView(volunteer.id(), volunteer.name(), volunteer.skills(),
                        volunteer.teamId(), volunteer.available()))
                .toList();
    }

    /**
     * Adds a volunteer and increments the assigned response team's member count when a team is chosen.
     *
     * @param name      display name
     * @param phone     contact number
     * @param skills    skills, null is stored as none
     * @param teamId    rescue team, or null
     * @param available true when the volunteer can be called now
     * @return the saved volunteer
     * @throws BadRequestException when teamId does not match an existing response team
     */


    public synchronized Volunteer create
    (
        String name, String phone,
        List<String> skills,
        String teamId,
        boolean available
    ) {
        TextValidation.requireMeaningful(name, "name", false);
        List<String> skillList = skills == null ? List.of() : List.copyOf(skills);
        for (String skill : skillList)
        {
            TextValidation.requireMeaningful(skill, "skills", false);
        }
        String normalizedTeamId = teamId == null || teamId.isBlank() ? null : teamId.trim();
        Team assignedTeam = null;
        if (normalizedTeamId != null)
        {
            assignedTeam = teams.findById(normalizedTeamId)
                    .orElseThrow(() -> new BadRequestException("Unknown response team: " + normalizedTeamId));
        }
        Volunteer saved = volunteers.save(new Volunteer(
                VOLUNTEER_ID_PREFIX + UUID.randomUUID(), name, phone, skillList, normalizedTeamId, available));
        if (assignedTeam != null)
        {
            try
            {
                teams.save(new Team(assignedTeam.id(), assignedTeam.name(), assignedTeam.memberCount() + 1));
            }
            catch (RuntimeException e)
            {
                volunteers.delete(saved.id());
                throw e;
            }
        }
        return saved;
    }
}