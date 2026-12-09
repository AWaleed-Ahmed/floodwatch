/*
 * File:    EmailAlertListener.java
 * Authors: Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 * Purpose: Emails each raised alert to the residents who follow its area at or below its level.
 */


package com.floodwatch.service.alerts;

import com.floodwatch.config.AppProperties;
import com.floodwatch.integration.EmailSender;
import com.floodwatch.model.Alert;
import com.floodwatch.model.Area;
import com.floodwatch.model.Subscription;
import com.floodwatch.model.UserAccount;
import com.floodwatch.repository.AreaRepository;
import com.floodwatch.repository.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;


/**
 * Observer that emails a raised alert to every user who follows the alert's area with a minimum level at or below
 * the alert's level and still has email alerts on. Each person gets one email per alert. A failure for one
 * recipient is logged and the others still get theirs. Demo alerts are emailed only when EMAIL_SEND_DEMO is true.
 * Logs hold user ids, never email addresses.
 *
 * @author Abdullah Waleed Ahmed, Muhammad Rehan Haider, Syed Ehtisham Haider Bukhari, Faheem Ahmad Khan
 */


@Component
@Order(3)
public class EmailAlertListener implements AlertListener {


    private static final Logger LOG = LoggerFactory.getLogger(EmailAlertListener.class);

    private final SubscriptionService subscriptions;
    private final UserRepository users;
    private final AreaRepository areas;
    private final EmailSender sender;
    private final AlertEmailComposer composer;
    private final boolean sendDemo;

    /**
     * Creates the listener.
     *
     * @param subscriptions area subscriptions
     * @param users         user accounts holding the sign-up addresses
     * @param areas         areas, for readable names
     * @param sender        email delivery strategy
     * @param composer      writes each email
     * @param props         application settings holding the demo email switch
     */


    public EmailAlertListener
    (
        SubscriptionService subscriptions,
        UserRepository users,
        AreaRepository areas,
        EmailSender sender,
        AlertEmailComposer composer,
        AppProperties props
    ) {
        this.subscriptions = subscriptions;
        this.users = users;
        this.areas = areas;
        this.sender = sender;
        this.composer = composer;
        this.sendDemo = props.email() != null && props.email().sendDemo();
    }

    /**
     * Emails the alert to each matching subscriber.
     *
     * @param alert the alert that was raised
     */


    @Override
    public void onAlert
    (
        Alert alert
    ) {
        if (alert.demo() && !sendDemo)
        {
            LOG.info("Demo alert {} not emailed (EMAIL_SEND_DEMO is false)", alert.id());
            return;
        }
        List<String> userIds = subscriptions.forArea(alert.areaId()).stream()
                .filter(s -> alert.level().compareTo(s.minLevel()) >= 0)
                .map(subscription -> subscription.userId())
                .distinct()
                .toList();
        if (userIds.isEmpty())
        {
            return;
        }
        String areaName = areas.findById(alert.areaId()).map(area -> area.name()).orElse(alert.areaId());
        Map<String, UserAccount> accounts = users.findAll().stream()
                .collect(Collectors.toMap(account -> account.id(), Function.identity(), (first, second) -> first));
        int sent = 0;
        int failed = 0;
        for (String userId : userIds)
        {
            UserAccount account = accounts.get(userId);
            if (account == null || !account.wantsEmailAlerts())
            {
                continue;
            }
            try
            {
                sender.send(composer.compose(alert, areaName, account));
                sent++;
            }
            catch (RuntimeException e)
            {
                failed++;
                LOG.warn("Alert {} email to user {} failed: {}", alert.id(), userId, e.getMessage());
            }
        }
        LOG.info("Alert {} emailed to {} subscriber(s), {} failed", alert.id(), sent, failed);
    }
}