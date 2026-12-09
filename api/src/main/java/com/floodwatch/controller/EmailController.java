/*
 * File:    EmailController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Exposes one-click email unsubscribe and the signed-in user's alert email setting.
 */


package com.floodwatch.controller;

import com.floodwatch.security.CurrentUser;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.EmailPreferenceService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;


/**
 * Alert email endpoints. POST /api/email/unsubscribe needs no login because the signed token in the link
 * identifies the account; it is also the target of the List-Unsubscribe-Post header for mail apps.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/email")
public class EmailController {


    private final EmailPreferenceService preferences;

    /**
     * Creates the controller.
     *
     * @param preferences alert email settings service
     */


    public EmailController
    (
        EmailPreferenceService preferences
    ) {
        this.preferences = preferences;
    }

    /**
     * Turns alert emails off for the account the link belongs to.
     *
     * @param token signed token from the unsubscribe link
     * @return HTTP 204 when emails are off
     */


    @PostMapping("/unsubscribe")
    public ResponseEntity<Void> unsubscribe
    (
        @RequestParam(required = false) String token
    ) {
        preferences.unsubscribe(token);
        return ResponseEntity.noContent().build();
    }

    /**
     * Returns the caller's alert email setting.
     *
     * @param request the request carrying the bearer token
     * @return whether alert emails are on, and the address
     */


    @GetMapping("/preferences")
    @RequiresRole({})
    public EmailPreferencesResponse get
    (
        HttpServletRequest request
    ) {
        return preferences.get(CurrentUser.of(request));
    }

    /**
     * Turns the caller's alert emails on or off.
     *
     * @param body    the new setting
     * @param request the request carrying the bearer token
     * @return the updated setting
     */


    @PutMapping("/preferences")
    @RequiresRole({})
    public EmailPreferencesResponse set
    (
        @Valid @RequestBody EmailPreferencesRequest body,
        HttpServletRequest request
    ) {
        return preferences.set(CurrentUser.of(request), body.enabled());
    }
}