package com.sicklesathi.alerts;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.RulesLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Scheduled monitoring agent that inspects latest RiskSnapshots for:
 *  (a) RED_FLAG -> Refer Immediately urgent alert email
 *  (b) ML probability >= threshold -> Experimental model flag, clinical review recommended
 * Enforces cooldown (default 12h), deduplication, retry/backoff, escalation past
 * referralEscalationHours, strict de-identification, and audit/notification logging.
 */
@Service
public class MonitoringAgentService {
    private static final Logger log = LoggerFactory.getLogger(MonitoringAgentService.class);

    private final PatientRepository patientRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final EmailAlertSender emailAlertSender;
    private final RulesLoader rulesLoader;
    private final AuditService auditService;

    private final double mlThreshold;
    private final long cooldownHours;
    private final String portalUrl;

    public MonitoringAgentService(
            PatientRepository patientRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository,
            EmailAlertSender emailAlertSender,
            RulesLoader rulesLoader,
            AuditService auditService,
            @Value("${ALERT_ML_THRESHOLD:0.65}") double mlThreshold,
            @Value("${ALERT_COOLDOWN_HOURS:12}") long cooldownHours,
            @Value("${ALERT_PORTAL_URL:http://localhost:5174}") String portalUrl
    ) {
        this.patientRepository = patientRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.emailAlertSender = emailAlertSender;
        this.rulesLoader = rulesLoader;
        this.auditService = auditService;
        this.mlThreshold = mlThreshold;
        this.cooldownHours = cooldownHours;
        this.portalUrl = portalUrl;
    }

    public record ScanSummary(int evaluatedPatients, int alertsTriggered, int escalationsTriggered, int skippedCooldownOrDedupe) {}

    @Scheduled(fixedDelayString = "${ALERT_MONITOR_INTERVAL_MS:300000}", initialDelay = 60_000)
    public void scheduledScan() {
        try {
            ScanSummary summary = runOnce(Instant.now());
            if (summary.alertsTriggered() > 0 || summary.escalationsTriggered() > 0) {
                log.info("Monitoring agent scan: {}", summary);
            }
        } catch (Exception ex) {
            log.warn("Monitoring agent scan skipped: {}", ex.getMessage());
        }
    }

    public ScanSummary runOnce(Instant now) {
        RulesConfig rules = rulesLoader.getActiveRules();
        int escalationHours = rules.getReferralEscalationHours() > 0 ? rules.getReferralEscalationHours() : 24;

        List<Patient> patients = patientRepository.findAll();
        List<User> allUsers = userRepository.findAll();
        List<Notification> existingAlerts = notificationRepository.findAllByOrderByCreatedAtDesc();

        Map<String, RiskSnapshot> latestByPatient = new HashMap<>();
        for (RiskSnapshot s : riskSnapshotRepository.findAll()) {
            RiskSnapshot cur = latestByPatient.get(s.getPatientId());
            if (cur == null || (s.getComputedAt() != null && (cur.getComputedAt() == null || s.getComputedAt().isAfter(cur.getComputedAt())))) {
                latestByPatient.put(s.getPatientId(), s);
            }
        }

        int triggered = 0;
        int escalated = 0;
        int skipped = 0;

        for (Patient p : patients) {
            RiskSnapshot snap = latestByPatient.get(p.getId());
            if (snap == null) continue;

            String trigger = evaluateTrigger(snap);
            if (trigger == null) continue;

            // Check dedupe (same patient + snapshot + trigger) and cooldown (default 12h)
            if (isDuplicate(existingAlerts, p.getId(), snap.getId(), trigger)
                    || isInCooldown(existingAlerts, p.getId(), trigger, now)) {
                skipped++;
                continue;
            }

            List<String> recipients = resolveRecipients(p, allUsers);
            AlertEmailBuilder.BuiltEmail email = AlertEmailBuilder.build(p, snap, trigger, portalUrl, now);
            EmailAlertSender.SendResult sendRes = emailAlertSender.send(recipients, email.subject(), email.body());

            Notification n = new Notification();
            n.setUserId(p.getAssignedAsha() != null ? p.getAssignedAsha() : "asha1");
            n.setChannel("EMAIL");
            n.setPatientId(p.getId());
            n.setPatientRef(email.patientRef());
            n.setSnapshotId(snap.getId());
            n.setTriggerType(trigger);
            n.setRiskLevel(snap.getLevel() != null ? snap.getLevel().name() : "LOW");
            n.setSubject(email.subject());
            n.setBodyPreview(email.body());
            n.setMessage(email.subject());
            n.setRecipients(sendRes.finalRecipients());
            n.setAttempts(sendRes.attempts());
            n.setStatus(sendRes.status());
            n.setCreatedAt(now);

            Notification saved = notificationRepository.save(n);
            existingAlerts.add(0, saved);
            auditService.log("monitoring-agent", "ALERT_DISPATCH", "notifications", saved.getId(),
                    "ref=" + email.patientRef() + ", trigger=" + trigger + ", status=" + sendRes.status());
            triggered++;
        }

        // Escalation pass: unacknowledged alerts older than referralEscalationHours
        for (Notification n : new ArrayList<>(existingAlerts)) {
            if (!"EMAIL".equals(n.getChannel())) continue;
            if (n.isEscalated() || n.getAcknowledgedAt() != null) continue;
            if (AlertEmailBuilder.TRIGGER_ESCALATION.equals(n.getTriggerType())) continue;
            if (!AlertEmailBuilder.TRIGGER_RED_FLAG.equals(n.getTriggerType())) continue;
            if (n.getCreatedAt() == null) continue;
            if (Duration.between(n.getCreatedAt(), now).toHours() < escalationHours) continue;

            Patient p = patients.stream().filter(x -> x.getId().equals(n.getPatientId())).findFirst().orElse(null);
            RiskSnapshot snap = latestByPatient.get(n.getPatientId());
            if (p == null || snap == null) continue;

            List<String> phcRecipients = resolvePhcEscalationRecipients(p, allUsers);
            AlertEmailBuilder.BuiltEmail escEmail = AlertEmailBuilder.build(p, snap, AlertEmailBuilder.TRIGGER_ESCALATION, portalUrl, now);
            EmailAlertSender.SendResult sendRes = emailAlertSender.send(phcRecipients, escEmail.subject(), escEmail.body());

            n.setEscalated(true);
            n.setEscalatedAt(now);
            notificationRepository.save(n);

            Notification escLog = new Notification();
            escLog.setUserId("phc-escalation");
            escLog.setChannel("EMAIL");
            escLog.setPatientId(p.getId());
            escLog.setPatientRef(escEmail.patientRef());
            escLog.setSnapshotId(snap.getId());
            escLog.setTriggerType(AlertEmailBuilder.TRIGGER_ESCALATION);
            escLog.setRiskLevel(snap.getLevel() != null ? snap.getLevel().name() : "RED_FLAG");
            escLog.setSubject(escEmail.subject());
            escLog.setBodyPreview(escEmail.body());
            escLog.setMessage(escEmail.subject());
            escLog.setRecipients(sendRes.finalRecipients());
            escLog.setAttempts(sendRes.attempts());
            escLog.setStatus(sendRes.status());
            escLog.setEscalated(true);
            escLog.setEscalatedAt(now);
            escLog.setCreatedAt(now);
            Notification savedEsc = notificationRepository.save(escLog);

            auditService.log("monitoring-agent", "ALERT_ESCALATED", "notifications", savedEsc.getId(),
                    "ref=" + escEmail.patientRef() + ", originalId=" + n.getId() + ", status=" + sendRes.status());
            escalated++;
        }

        return new ScanSummary(patients.size(), triggered, escalated, skipped);
    }

    public String evaluateTrigger(RiskSnapshot snap) {
        if (snap == null) return null;
        if (snap.getLevel() == RiskSnapshot.Level.RED_FLAG) {
            return AlertEmailBuilder.TRIGGER_RED_FLAG;
        }
        if (snap.getMlSecondOpinion() != null && snap.getMlSecondOpinion().getProbability() >= mlThreshold) {
            return AlertEmailBuilder.TRIGGER_ML_FLAG;
        }
        return null;
    }

    public boolean isDuplicate(List<Notification> existing, String patientId, String snapshotId, String trigger) {
        if (snapshotId == null) return false;
        return existing.stream().anyMatch(n ->
                Objects.equals(patientId, n.getPatientId())
                        && Objects.equals(snapshotId, n.getSnapshotId())
                        && Objects.equals(trigger, n.getTriggerType()));
    }

    public boolean isInCooldown(List<Notification> existing, String patientId, String trigger, Instant now) {
        Instant cutoff = now.minus(Duration.ofHours(Math.max(1, cooldownHours)));
        return existing.stream().anyMatch(n ->
                "EMAIL".equals(n.getChannel())
                        && Objects.equals(patientId, n.getPatientId())
                        && Objects.equals(trigger, n.getTriggerType())
                        && n.getCreatedAt() != null
                        && !n.getCreatedAt().isBefore(cutoff));
    }

    private List<String> resolveRecipients(Patient p, List<User> users) {
        Set<String> emails = new LinkedHashSet<>();
        for (User u : users) {
            if (!u.isEmailAlertsEnabled()) continue;
            String em = u.getEmail();
            if (em == null || !em.contains("@")) continue;
            if (u.getUsername().equalsIgnoreCase(p.getAssignedAsha())) emails.add(em);
            else if (u.getRole() == User.Role.DOCTOR && (p.getDistrict() == null || p.getDistrict().equalsIgnoreCase(u.getDistrict()))) emails.add(em);
            else if (u.getRole() == User.Role.PHC_NURSE && (p.getPhc() == null || p.getPhc().equalsIgnoreCase(u.getPhc()))) emails.add(em);
        }
        if (emails.isEmpty()) {
            emails.add("phc-duty@sicklesathi.local");
        }
        return new ArrayList<>(emails);
    }

    private List<String> resolvePhcEscalationRecipients(Patient p, List<User> users) {
        Set<String> emails = new LinkedHashSet<>();
        for (User u : users) {
            if (u.getEmail() != null && u.getEmail().contains("@")
                    && (u.getRole() == User.Role.PHC_NURSE || u.getRole() == User.Role.ADMIN)) {
                emails.add(u.getEmail());
            }
        }
        if (emails.isEmpty()) emails.add("phc-escalation@sicklesathi.local");
        return new ArrayList<>(emails);
    }
}
