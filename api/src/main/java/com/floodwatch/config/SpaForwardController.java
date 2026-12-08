/*
 * File:    SpaForwardController.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Forwards client-side React Router routes to index.html in single-service deployments.
 */


package com.floodwatch.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;


/**
 * Serves the React single-page application for non-API routes without extensions so browser
 * refreshes on /dashboard, /login or /admin work when Spring Boot hosts the built frontend.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Controller
public class SpaForwardController {


    /**
     * Forwards top-level and two-segment client routes to index.html.
     *
     * @return forward view name
     */


    @GetMapping({"/{path:^(?!api$)[^\\.]*}", "/{path:^(?!api$)[^\\.]*}/{subpath:[^\\.]*}"})
    public String forward() {
        return "forward:/index.html";
    }
}