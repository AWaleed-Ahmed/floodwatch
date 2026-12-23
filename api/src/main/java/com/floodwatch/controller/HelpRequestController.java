/*
 * File:    HelpRequestController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lets residents submit and check their own help requests.
 */


package com.floodwatch.controller;

import com.floodwatch.model.HelpRequestDetails;
import com.floodwatch.model.Incident;
import com.floodwatch.model.IncidentLimits;
import com.floodwatch.model.IncidentStatus;
import com.floodwatch.model.ResponseProgress;
import com.floodwatch.model.Role;
import com.floodwatch.security.CurrentUser;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.incidents.IncidentService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;


/**
 * Creates incident reports from resident requests and returns only the caller's own request summary.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/help-requests")
@RequiresRole({Role.RESIDENT})
public class HelpRequestController {


    private final IncidentService incidents;

    /**
     * Creates the controller.
     *
     * @param incidents shared incident workflow service
     */


    public HelpRequestController
    (
        IncidentService incidents
    ) {
        this.incidents = incidents;
    }

    /**
     * Opens a resident request.
     *
     * @param body validated request fields
     * @param request authenticated request
     * @return safe view of the new incident
     */


    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Summary create
    (
        @Valid @RequestBody Submission body,
        HttpServletRequest request
    ) {
        String phone = body.phone() == null || body.phone().isBlank() ? null : body.phone().strip();
        HelpRequestDetails details = new HelpRequestDetails(body.people(), body.need(), phone);
        return summary(incidents.requestHelp(details, body.latitude(), body.longitude(), body.note(), CurrentUser.of(request).id()));
    }

    /**
     * Reads the signed-in resident's active or latest request.
     *
     * @param request authenticated request
     * @return safe request summary or HTTP 204
     */


    @GetMapping("/mine")
    public ResponseEntity<Summary> mine
    (
        HttpServletRequest request
    ) {
        Incident incident = incidents.myHelpRequest(CurrentUser.of(request).id());
        if (incident == null)
        {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(summary(incident));
    }

    /**
     * Builds a view without contact, location or staff details.
     *
     * @param incident resident incident
     * @return visible request fields
     */


    private static Summary summary
    (
        Incident incident
    ) {
        return new Summary(incident.id(), incident.status(), incident.helpRequest().people(),
                incident.helpRequest().need(), incident.updatedAt(), incident.currentProgress());
    }


    /**
     * The resident's input fields.
     *
     * @param latitude latitude inside Pakistan
     * @param longitude longitude inside Pakistan
     * @param people number of people needing help
     * @param need requested category
     * @param note optional details
     * @param phone optional contact number
     * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
     */


    public record Submission
    (
        @NotNull @DecimalMin(IncidentLimits.LATITUDE_MIN) @DecimalMax(IncidentLimits.LATITUDE_MAX) Double latitude, @NotNull @DecimalMin(IncidentLimits.LONGITUDE_MIN) @DecimalMax(IncidentLimits.LONGITUDE_MAX) Double longitude,
        @NotNull @Min(1) @Max(50) Integer people,
        @NotNull HelpRequestDetails.Need need,
        @Size(max = 500) String note, @Size(max = 20) String phone
    ) {


    }


    /**
     * The resident-facing state of a request.
     *
     * @param id case reference
     * @param status tracking status
     * @param people number of people needing help
     * @param need requested category
     * @param updatedAt last case change
     * @param progress step the assigned team last reported, or null
     * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
     */


    public record Summary
    (
        String id,
        IncidentStatus status,
        int people,
        HelpRequestDetails.Need need,
        Instant updatedAt,
        ResponseProgress progress
    ) {


    }
}