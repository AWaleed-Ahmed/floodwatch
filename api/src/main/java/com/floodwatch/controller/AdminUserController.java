/*
 * File:    AdminUserController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Lets administrators create responder and coordinator accounts in the users table.
 */


package com.floodwatch.controller;

import com.floodwatch.model.Role;
import com.floodwatch.security.CurrentUser;
import com.floodwatch.security.RequiresRole;
import com.floodwatch.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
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
     * Lists every administrator, coordinator and responder account.
     *
     * @return staff accounts without sensitive credentials
     */


    @GetMapping
    public List<StaffAccountResponse> list() {
        return auth.listStaff();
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

    /**
     * Deletes an administrator, coordinator or responder account.
     *
     * @param id      id of the staff account
     * @param request current HTTP request holding the signed-in administrator
     */


    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete
    (
        @PathVariable String id,
        HttpServletRequest request
    ) {
        auth.deleteStaff(id, CurrentUser.of(request));
    }
}