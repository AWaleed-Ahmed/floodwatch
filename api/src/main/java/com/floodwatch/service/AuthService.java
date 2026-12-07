/*
 * File:    AuthService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Handles resident registration, password sign-in, and admin staff account creation.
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
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class AuthService {


    private static final int MAX_PASSWORD_BYTES = 72;
    private static final String USER_ID_PREFIX = "user-";
    private static final String DUPLICATE_EMAIL = "An account with this email already exists.";
    private static final String INVALID_CREDENTIALS = "Invalid email or password.";

    private final UserRepository users;
    private final JavaTokenService tokens;
    private final Clock clock;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final ReentrantLock registrationLock = new ReentrantLock();

    /**
     * Creates the authentication service.
     *
     * @param users  user account repository
     * @param tokens JWT issuer and verifier
     * @param clock  source of the current time
     */


    public AuthService
    (
        UserRepository users,
        JavaTokenService tokens,
        Clock clock
    ) {
        this.users = users;
        this.tokens = tokens;
        this.clock = clock;
    }

    /**
     * Registers a new confirmed resident account and returns a signed session.
     *
     * @param body validated registration details
     * @return signed JWT session and public user profile
     * @throws BadRequestException when the password exceeds BCrypt's 72-byte limit
     * @throws ConflictException   when an account already uses the email
     */


    public AuthResponse registerResident
    (
        RegisterRequest body
    ) {
        UserAccount created = createAccount(body.email(), body.password(), body.displayName(), Role.RESIDENT);
        return issueSession(created);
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
        UserAccount created = createAccount(body.email(), body.password(), body.displayName(), body.role());
        return toMe(created);
    }

    /**
     * Validates password bounds, enforces unique email and username, hashes the password and stores the row.
     *
     * @param rawEmail       email address
     * @param rawPassword    raw password
     * @param rawDisplayName display name
     * @param role           assigned application role
     * @return stored user account
     */


    private UserAccount createAccount
    (
        String rawEmail, String rawPassword, String rawDisplayName,
        Role role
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
                    clock.instant()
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