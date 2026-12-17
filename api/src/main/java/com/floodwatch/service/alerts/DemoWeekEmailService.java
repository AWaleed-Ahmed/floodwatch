/*
 * File:    DemoWeekEmailService.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Emails a demo flood warning for the next 7 days to one fixed address.
 */


package com.floodwatch.service.alerts;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailDeliveryException;
import com.floodwatch.integration.EmailSender;
import com.floodwatch.model.Area;
import com.floodwatch.model.RiskAssessment;
import com.floodwatch.repository.AreaRepository;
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
 * Sends the administrator's 7-day demo email, built from the same risk assessments as the risk page. The recipient
 * is fixed here, so a caller can never choose who gets the email. At most one email goes out each minute.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Service
public class DemoWeekEmailService {


    static final String RECIPIENT = "contact@ehtishamhaider.dev";
    private static final Duration SEND_INTERVAL = Duration.ofMinutes(1);
    private static final Logger LOG = LoggerFactory.getLogger(DemoWeekEmailService.class);

    private final AreaRepository areas;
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
     * @param risk     flood risk for each of the next 7 days
     * @param composer writes the email
     * @param sender   email delivery strategy
     * @param props    application settings, used to tell whether real emails can be sent
     * @param clock    source of the current time
     */


    public DemoWeekEmailService
    (
        AreaRepository areas,
        RiskAssessmentService risk,
        AlertEmailComposer composer,
        EmailSender sender,
        AppProperties props,
        Clock clock
    ) {
        this.areas = areas;
        this.risk = risk;
        this.composer = composer;
        this.sender = sender;
        this.props = props;
        this.clock = clock;
    }

    /**
     * Sends one demo email covering today and the next 6 days, in Pakistan time.
     *
     * @param areaId id of the area
     * @return the address the email was sent to
     * @throws NotFoundException           when the area does not exist
     * @throws TooManyRequestsException    when a demo email was sent less than a minute ago
     * @throws ServiceUnavailableException when email is not configured, no day has a forecast, or delivery fails
     */


    public synchronized String send
    (
        String areaId
    ) {
        Area area = areas.findById(areaId).orElseThrow(() -> new NotFoundException("Unknown area: " + areaId));
        if (props.email() == null || !props.email().configured())
        {
            throw new ServiceUnavailableException("Email is not set up on the server. Set EMAIL_API_KEY and EMAIL_FROM, then restart it.");
        }
        if (lastSent != null && clock.instant().isBefore(lastSent.plus(SEND_INTERVAL)))
        {
            throw new TooManyRequestsException("A 7-day demo email was already sent in the last minute.");
        }
        List<RiskAssessment> week = risk.weekFor(areaId);
        if (week.stream().allMatch(day -> day.level() == null))
        {
            throw new ServiceUnavailableException("The live forecast is unavailable, so there is no 7-day warning to send. Please try again later.");
        }
        try
        {
            sender.send(composer.composeDemoWeek(area, week, RECIPIENT));
        }
        catch (EmailDeliveryException e)
        {
            LOG.warn("7-day demo email for area {} failed: {}", areaId, e.getMessage());
            throw new ServiceUnavailableException(e.getMessage());
        }
        lastSent = clock.instant();
        return RECIPIENT;
    }
}