/*
 * File:    AdminUserController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lets administrators create responder and coordinator accounts in the users table.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Role;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


/**
 * Provisions FloodWatch staff accounts. Public sign-up through /api/auth/register creates only
 * resident accounts and cannot assign a staff role.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@RestController
@RequestMapping("/api/admin/users")
@RequiresRole({Role.ADMIN})
public class AdminUserController {


    private final AuthService auth;

    /**
     * Creates the controller.
     *
     * @param auth authentication service
     */


    public AdminUserController
    (
        AuthService auth
    ) {
        this.auth = auth;
    }

    /**
     * Creates a staff account and assigns its server-managed role.
     *
     * @param body staff account fields
     * @return HTTP 201 with the created account's public details
     */


    @PostMapping
    public ResponseEntity<MeResponse> create
    (
        @Valid @RequestBody CreateStaffAccountRequest body
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.createStaff(body));
    }
}