/*
 * File:    EmailPreferenceService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Turns flood alert emails on or off for an account, including one-click unsubscribe links.
 */


package com.floodwatch.service;

import com.floodwatch.controller.EmailPreferencesResponse;
import com.floodwatch.model.User;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.security.UnsubscribeTokens;
import java.time.Clock;
import org.springframework.stereotype.Service;


/**
 * Manages whether alert emails are sent to an account's sign-up address. An unsubscribe link works without
 * signing in and only ever turns emails off. Turning emails back on from the Alerts page records acceptance of
 * the current Terms of Service when the account has not accepted them yet.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class EmailPreferenceService {


    private static final String INVALID_LINK = "This unsubscribe link is not valid. Sign in and turn off email alerts on the Alerts page instead.";
    private static final String UNKNOWN_ACCOUNT = "Account not found.";

    private final UserRepository users;
    private final UnsubscribeTokens tokens;
    private final Clock clock;

    /**
     * Creates the service.
     *
     * @param users  user account repository
     * @param tokens unsubscribe link signer
     * @param clock  source of the current time
     */


    public EmailPreferenceService
    (
        UserRepository users,
        UnsubscribeTokens tokens,
        Clock clock
    ) {
        this.users = users;
        this.tokens = tokens;
        this.clock = clock;
    }

    /**
     * Turns alert emails off for the account an unsubscribe link belongs to. Using a link twice is harmless.
     *
     * @param token signed token from the unsubscribe link
     * @throws BadRequestException when the token is invalid or its account no longer exists
     */


    public synchronized void unsubscribe
    (
        String token
    ) {
        UserAccount account = tokens.userIdFor(token)
                .flatMap(users::findById)
                .orElseThrow(() -> new BadRequestException(INVALID_LINK));
        if (Boolean.TRUE.equals(account.emailAlerts()))
        {
            users.save(account.withEmailAlerts(false));
        }
    }

    /**
     * Returns the caller's email alert setting.
     *
     * @param user signed-in user
     * @return whether alert emails are on, and the address they go to
     * @throws NotFoundException when the account no longer exists
     */


    public EmailPreferencesResponse get
    (
        User user
    ) {
        return toResponse(load(user));
    }

    /**
     * Turns the caller's alert emails on or off. Turning them on also records acceptance of the current terms
     * for an account that has not accepted any yet.
     *
     * @param user    signed-in user
     * @param enabled true to send alert emails, false to stop them
     * @return the updated setting
     * @throws NotFoundException when the account no longer exists
     */


    public synchronized EmailPreferencesResponse set
    (
        User user,
        boolean enabled
    ) {
        UserAccount account = load(user);
        UserAccount updated = account.withEmailAlerts(enabled);
        if (enabled && account.termsAcceptedAt() == null)
        {
            updated = new UserAccount(account.id(), account.email(), account.username(), account.passwordHash(), account.displayName(),
                    account.role(), account.teamId(), account.createdAt(), TermsOfService.CURRENT_VERSION, clock.instant(), true);
        }
        return toResponse(users.save(updated));
    }

    /**
     * Loads the stored account of a signed-in user.
     *
     * @param user signed-in user
     * @return the stored account
     * @throws NotFoundException when the account no longer exists
     */


    private UserAccount load
    (
        User user
    ) {
        return users.findById(user.id()).orElseThrow(() -> new NotFoundException(UNKNOWN_ACCOUNT));
    }

    /**
     * Maps an account to the email setting response.
     *
     * @param account stored account
     * @return the setting
     */


    private static EmailPreferencesResponse toResponse
    (
        UserAccount account
    ) {
        return new EmailPreferencesResponse(account.wantsEmailAlerts(), account.email());
    }
}