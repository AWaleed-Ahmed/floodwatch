/*
 * File:    DemoWeekEmailService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Emails a demo flood warning for the next 7 days to every account with email alerts on.
 */


package com.floodwatch.service.alerts;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailDeliveryException;
import com.floodwatch.integration.EmailSender;
import com.floodwatch.model.Area;
import com.floodwatch.model.RiskAssessment;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.UserRepository;
import com.floodwatch.service.BusinessRuleException;
import com.floodwatch.service.NotFoundException;
import com.floodwatch.service.ServiceUnavailableException;
import com.floodwatch.service.TooManyRequestsException;
import com.floodwatch.service.risk.RiskAssessmentService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;


/**
 * Sends the administrator's 7-day demo email, built from the same risk assessments as the risk page. The recipients
 * are chosen here from the accounts that agreed to alert emails, so a caller can never pick an address. It can run
 * at most once a minute.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class DemoWeekEmailService {


    private static final Duration SEND_INTERVAL = Duration.ofMinutes(1);
    private static final Duration SEND_GAP = Duration.ofMillis(250);
    private static final Logger LOG = LoggerFactory.getLogger(DemoWeekEmailService.class);

    private final AreaRepository areas;
    private final UserRepository users;
    private final RiskAssessmentService risk;
    private final AlertEmailComposer composer;
    private final EmailSender sender;
    private final AppProperties props;
    private final Clock clock;
    private Instant lastSent;

    /**
     * Creates the service.
     *
     * @param areas    area storage, used to reject unknown areas
     * @param users    accounts, used to choose the recipients
     * @param risk     flood risk for each of the next 7 days
     * @param composer writes the email
     * @param sender   email delivery strategy
     * @param props    application settings, used to tell whether real emails can be sent
     * @param clock    source of the current time
     */


    public DemoWeekEmailService
    (
        AreaRepository areas,
        UserRepository users,
        RiskAssessmentService risk,
        AlertEmailComposer composer,
        EmailSender sender,
        AppProperties props,
        Clock clock
    ) {
        this.areas = areas;
        this.users = users;
        this.risk = risk;
        this.composer = composer;
        this.sender = sender;
        this.props = props;
        this.clock = clock;
    }

    /**
     * Describes the email that would be sent, without sending anything.
     *
     * @param areaId id of the area
     * @return subject and recipient counts
     * @throws NotFoundException           when the area does not exist
     * @throws ServiceUnavailableException when demo email is not set up or no day has a forecast
     */


    public DemoWeekEmailPreview preview
    (
        String areaId
    ) {
        Area area = findArea(areaId);
        checkEmailIsSetUp();
        List<RiskAssessment> week = forecastFor(areaId);
        List<UserAccount> accounts = users.findAll();
        int recipients = optedIn(accounts).size();
        return new DemoWeekEmailPreview(composer.demoWeekSubject(area, week), recipients, accounts.size() - recipients);
    }

    /**
     * Sends the demo email, covering today and the next 6 days in Pakistan time, to every account with email
     * alerts on. Each person gets a separate email, and one failure does not stop the others.
     *
     * @param areaId id of the area
     * @return how many emails were sent, failed and skipped
     * @throws NotFoundException           when the area does not exist
     * @throws BusinessRuleException       when no account has email alerts on
     * @throws TooManyRequestsException    when the demo email was sent less than a minute ago
     * @throws ServiceUnavailableException when demo email is not set up, no day has a forecast, or every email fails
     */


    public synchronized DemoWeekEmailResult send
    (
        String areaId
    ) {
        Area area = findArea(areaId);
        checkEmailIsSetUp();
        if (lastSent != null && clock.instant().isBefore(lastSent.plus(SEND_INTERVAL)))
        {
            throw new TooManyRequestsException("A 7-day demo email was already sent in the last minute.");
        }
        List<RiskAssessment> week = forecastFor(areaId);
        List<UserAccount> accounts = users.findAll();
        List<UserAccount> recipients = optedIn(accounts);
        if (recipients.isEmpty())
        {
            throw new BusinessRuleException("No account has email alerts turned on, so nothing was sent.");
        }
        int sent = 0;
        int failed = 0;
        String lastError = "";
        for (UserAccount account : recipients)
        {
            if (sent + failed > 0)
            {
                pause();
            }
            try
            {
                sender.send(composer.composeDemoWeek(area, week, account));
                sent++;
            }
            catch (RuntimeException e)
            {
                failed++;
                lastError = e instanceof EmailDeliveryException ? e.getMessage() : "The email could not be written.";
                LOG.warn("7-day demo email to user {} failed: {}", account.id(), e.getMessage());
            }
        }
        LOG.info("7-day demo email for area {}: {} sent, {} failed", areaId, sent, failed);
        if (sent == 0)
        {
            throw new ServiceUnavailableException("No email was sent. " + lastError);
        }
        lastSent = clock.instant();
        return new DemoWeekEmailResult(sent, failed, accounts.size() - recipients.size());
    }

    /**
     * Finds the area.
     *
     * @param areaId id of the area
     * @return the area
     * @throws NotFoundException when the area does not exist
     */


    private Area findArea
    (
        String areaId
    ) {
        return areas.findById(areaId).orElseThrow(() -> new NotFoundException("Unknown area: " + areaId));
    }

    /**
     * Checks that the server can and may send demo emails.
     *
     * @throws ServiceUnavailableException when the key, the sender address or the demo switch is missing
     */


    private void checkEmailIsSetUp() {
        if (props.email() == null || !props.email().configured())
        {
            throw new ServiceUnavailableException("Email is not set up on the server. Set EMAIL_API_KEY and EMAIL_FROM, then restart it.");
        }
        if (!props.email().sendDemo())
        {
            throw new ServiceUnavailableException("Demo emails are switched off. Set EMAIL_SEND_DEMO to true, then restart the server.");
        }
    }

    /**
     * Loads the risk for the next 7 days.
     *
     * @param areaId id of the area
     * @return one assessment per day, today first
     * @throws ServiceUnavailableException when no day has a reliable forecast
     */


    private List<RiskAssessment> forecastFor
    (
        String areaId
    ) {
        List<RiskAssessment> week = risk.weekFor(areaId);
        if (week.stream().allMatch(day -> day.level() == null))
        {
            throw new ServiceUnavailableException("The live forecast is unavailable, so there is no 7-day warning to send. Please try again later.");
        }
        return week;
    }

    /**
     * Keeps the accounts that agreed to alert emails and have not turned them off.
     *
     * @param accounts every account
     * @return accounts that may be emailed
     */


    private static List<UserAccount> optedIn
    (
        List<UserAccount> accounts
    ) {
        return accounts.stream()
                .filter(account -> account.wantsEmailAlerts() && account.email() != null && !account.email().isBlank())
                .toList();
    }

    /**
     * Waits between two emails to stay within the provider's rate limit.
     */


    private static void pause() {
        try
        {
            Thread.sleep(SEND_GAP.toMillis());
        }
        catch (InterruptedException e)
        {
            Thread.currentThread().interrupt();
        }
    }
}