/*
 * File:    AuthController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Exposes Java registration, login, and current-user endpoints.
 */


package com.floodwatch.controller;

import com.floodwatch.model.User;
import com.floodwatch.security.CurrentUser;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


/**
 * Handles resident registration, password sign-in, and caller profile lookup in Java.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/auth")
public class AuthController {


    private final AuthService auth;

    /**
     * Creates the controller.
     *
     * @param auth authentication service
     */


    public AuthController
    (
        AuthService auth
    ) {
        this.auth = auth;
    }

    /**
     * Registers a new resident account and signs them in immediately.
     *
     * @param body resident registration details
     * @return HTTP 201 with signed session token and profile
     */


    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register
    (
        @Valid @RequestBody RegisterRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.registerResident(body));
    }

    /**
     * Signs an existing user in with email or username and password.
     *
     * @param body login credentials
     * @return HTTP 200 with signed session token and profile
     */


    @PostMapping("/login")
    public AuthResponse login
    (
        @Valid @RequestBody LoginRequest body
    ) {
        return auth.login(body);
    }

    /**
     * Returns the account of the caller. Any logged-in user may call this.
     *
     * @param request the request carrying the bearer token
     * @return the caller's public profile and application role
     */


    @GetMapping("/me")
    @RequiresRole({})
    public MeResponse me
    (
        HttpServletRequest request
    ) {
        User user = CurrentUser.of(request);
        return new MeResponse(user.id(), user.username(), user.displayName(), user.role(), user.teamId());
    }
}