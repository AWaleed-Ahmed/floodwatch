/*
 * File:    AuthService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Handles resident registration with terms and area, password sign-in, and admin staff account creation.
 */


package com.floodwatch.service;

import com.floodwatch.controller.AuthResponse;
import com.floodwatch.controller.CreateStaffAccountRequest;
import com.floodwatch.controller.LoginRequest;
import com.floodwatch.controller.MeResponse;
import com.floodwatch.controller.RegisterRequest;
import com.floodwatch.model.Role;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.security.JavaTokenService;
import com.floodwatch.service.alerts.SubscriptionService;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.Collectors;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;


/**
 * Manages FloodWatch user accounts stored in the Supabase users table and issues Java JWTs.
 * Public registration always creates RESIDENT accounts; only admins may add RESPONDER and COORDINATOR accounts.
 * A resident must accept the current Terms of Service and pick an Islamabad sector, which they then follow for alerts.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class AuthService {


    private static final int MAX_PASSWORD_BYTES = 72;
    private static final String USER_ID_PREFIX = "user-";
    private static final String DUPLICATE_EMAIL = "An account with this email already exists.";
    private static final String INVALID_CREDENTIALS = "Invalid email or password.";
    private static final String TERMS_REQUIRED = "You must accept the Terms of Service to sign up.";
    private static final String TERMS_OUTDATED = "The Terms of Service have changed. Reload the page and review the current terms before signing up.";
    private static final String UNKNOWN_AREA = "Choose an Islamabad sector for your flood alerts.";

    private final UserRepository users;
    private final SubscriptionService subscriptions;
    private final JavaTokenService tokens;
    private final Clock clock;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final ReentrantLock registrationLock = new ReentrantLock();

    /**
     * Creates the authentication service.
     *
     * @param users         user account repository
     * @param subscriptions area subscriptions, used to follow the sign-up area
     * @param tokens        JWT issuer and verifier
     * @param clock         source of the current time
     */


    public AuthService
    (
        UserRepository users,
        SubscriptionService subscriptions,
        JavaTokenService tokens,
        Clock clock
    ) {
        this.users = users;
        this.subscriptions = subscriptions;
        this.tokens = tokens;
        this.clock = clock;
    }

    /**
     * Registers a new resident who accepted the Terms of Service, follows their sign-up area with the default
     * minimum level, and returns a signed session. The terms and area are checked before anything is stored,
     * and the account is removed again if the subscription cannot be saved.
     *
     * @param body validated registration details
     * @return signed JWT session and public user profile
     * @throws BadRequestException   when the terms were not accepted, are outdated, the area is unknown,
     *                               or the password exceeds BCrypt's 72-byte limit
     * @throws BusinessRuleException when the area is an experimental area that cannot be followed
     * @throws ConflictException     when an account already uses the email
     */


    public AuthResponse registerResident
    (
        RegisterRequest body
    ) {
        requireAcceptedTerms(body);
        String areaId = body.areaId().trim();
        requireFollowableArea(areaId);
        UserAccount created = createAccount(body.email(), body.password(), body.displayName(), Role.RESIDENT, true);
        try
        {
            subscriptions.subscribe(created.toUser(), areaId, null);
        }
        catch (RuntimeException e)
        {
            users.delete(created.id());
            throw e;
        }
        return issueSession(created);
    }

    /**
     * Checks that the sign-up accepted the current Terms of Service.
     *
     * @param body registration details
     * @throws BadRequestException when the terms were not accepted or an older version was shown
     */


    private static void requireAcceptedTerms
    (
        RegisterRequest body
    ) {
        if (!Boolean.TRUE.equals(body.acceptTerms()))
        {
            throw new BadRequestException(TERMS_REQUIRED);
        }
        if (!TermsOfService.CURRENT_VERSION.equals(body.termsVersion()))
        {
            throw new BadRequestException(TERMS_OUTDATED);
        }
    }

    /**
     * Checks that the sign-up area exists and supports alerts, before any account is stored.
     *
     * @param areaId id of the chosen area
     * @throws BadRequestException   when the area does not exist
     * @throws BusinessRuleException when the area is experimental
     */


    private void requireFollowableArea
    (
        String areaId
    ) {
        try
        {
            subscriptions.requireFollowable(areaId);
        }
        catch (NotFoundException e)
        {
            throw new BadRequestException(UNKNOWN_AREA);
        }
    }

    /**
     * Verifies credentials against the users table and returns a signed session.
     *
     * @param body login email or username and password
     * @return signed JWT session and public user profile
     * @throws UnauthorizedException when no account matches or the password is wrong
     */


    public AuthResponse login
    (
        LoginRequest body
    ) {
        String identifier = body.email().trim().toLowerCase(Locale.ROOT);
        UserAccount account = users.findAll().stream()
                .filter(existing -> identifier.equals(existing.email().toLowerCase(Locale.ROOT))
                        || identifier.equals(existing.username().toLowerCase(Locale.ROOT)))
                .findFirst()
                .orElseThrow(() -> new UnauthorizedException(INVALID_CREDENTIALS));
        if (!encoder.matches(body.password(), account.passwordHash()))
        {
            throw new UnauthorizedException(INVALID_CREDENTIALS);
        }
        return issueSession(account);
    }

    /**
     * Creates a responder or coordinator account on behalf of an administrator.
     *
     * @param body validated staff account details
     * @return the created account's public profile
     * @throws BadRequestException when the requested role is not staff or the password exceeds 72 bytes
     * @throws ConflictException   when an account already uses the email
     */


    public MeResponse createStaff
    (
        CreateStaffAccountRequest body
    ) {
        if (body.role() != Role.RESPONDER && body.role() != Role.COORDINATOR)
        {
            throw new BadRequestException("Only responder and coordinator accounts can be added here.");
        }
        UserAccount created = createAccount(body.email(), body.password(), body.displayName(), body.role(), false);
        return toMe(created);
    }

    /**
     * Validates password bounds, enforces unique email and username, hashes the password and stores the row.
     *
     * @param rawEmail       email address
     * @param rawPassword    raw password
     * @param rawDisplayName display name
     * @param role           assigned application role
     * @param acceptedTerms  true when the user accepted the current Terms of Service, which also turns on alert emails
     * @return stored user account
     */


    private UserAccount createAccount
    (
        String rawEmail, String rawPassword, String rawDisplayName,
        Role role,
        boolean acceptedTerms
    ) {
        if (rawPassword.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES)
        {
            throw new BadRequestException("Password must be at most 72 bytes.");
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        String displayName = rawDisplayName.trim();
        registrationLock.lock();
        try
        {
            List<UserAccount> existing = users.findAll();
            boolean emailTaken = existing.stream()
                    .anyMatch(user -> email.equals(user.email().toLowerCase(Locale.ROOT)));
            if (emailTaken)
            {
                throw new ConflictException(DUPLICATE_EMAIL);
            }
            String username = uniqueUsername(email, existing);
            String hash = encoder.encode(rawPassword);
            UserAccount account = new UserAccount(
                    USER_ID_PREFIX + UUID.randomUUID(),
                    email,
                    username,
                    hash,
                    displayName,
                    role,
                    null,
                    clock.instant(),
                    acceptedTerms ? TermsOfService.CURRENT_VERSION : null,
                    acceptedTerms ? clock.instant() : null,
                    acceptedTerms
            );
            return users.save(account);
        }
        finally
        {
            registrationLock.unlock();
        }
    }

    /**
     * Derives a unique lowercase username from the email prefix.
     *
     * @param email    normalized email address
     * @param existing currently stored accounts
     * @return unique username
     */


    private static String uniqueUsername
    (
        String email,
        List<UserAccount> existing
    ) {
        Set<String> taken = existing.stream()
                .map(user -> user.username().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        String base = email.substring(0, email.indexOf('@'));
        if (!taken.contains(base))
        {
            return base;
        }
        int suffix = 2;
        while (taken.contains(base + "-" + suffix))
        {
            suffix++;
        }
        return base + "-" + suffix;
    }

    /**
     * Builds the AuthResponse for an authenticated account.
     *
     * @param account verified user account
     * @return token, expiry and public profile
     */


    private AuthResponse issueSession
    (
        UserAccount account
    ) {
        JavaTokenService.IssuedToken issued = tokens.issueToken(account.toUser());
        return new AuthResponse(issued.token(), issued.expiresAt(), toMe(account));
    }

    /**
     * Maps a stored account to the public MeResponse without sensitive fields.
     *
     * @param account user account
     * @return public profile
     */


    private static MeResponse toMe
    (
        UserAccount account
    ) {
        return new MeResponse(account.id(), account.username(), account.displayName(), account.role(), account.teamId());
    }
}