package com.sicklesathi.common.service;

import com.sicklesathi.common.model.SmsOutboxEntry;
import com.sicklesathi.common.repository.SmsOutboxRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;

/**
 * Simulated SMS provider (writes to sms_outbox without calling external telecom APIs).
 * Swap with Twilio/MSG91 implementation via SMS_PROVIDER env var when credentials are supplied.
 */
@Service
public class SimulatedSmsProvider implements SmsProvider {
    private static final Logger log = LoggerFactory.getLogger(SimulatedSmsProvider.class);

    private final SmsOutboxRepository outboxRepository;
    private final String configuredProvider;

    public SimulatedSmsProvider(
            SmsOutboxRepository outboxRepository,
            @Value("${sicklesathi.sms.provider:simulated}") String configuredProvider
    ) {
        this.outboxRepository = outboxRepository;
        this.configuredProvider = configuredProvider;
    }

    @Override
    public String providerName() {
        return configuredProvider;
    }

    @Override
    public SmsOutboxEntry send(String toNumber, String payload) {
        String safePayload = payload != null && payload.length() > 160 ? payload.substring(0, 160) : (payload == null ? "" : payload);
        SmsOutboxEntry entry = new SmsOutboxEntry();
        entry.setToNumber(toNumber);
        entry.setPayload(safePayload);
        entry.setProvider("simulated");
        entry.setStatus(SmsOutboxEntry.Status.SIMULATED);
        entry.setCreatedAt(Instant.now());
        log.info("Simulated SMS queued (len={}): provider={}", safePayload.length(), configuredProvider);
        return outboxRepository.save(entry);
    }
}
