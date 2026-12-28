package com.sicklesathi.asha.service;

import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.Referral;
import com.sicklesathi.common.model.RulesConfig;
import com.sicklesathi.common.model.TaskItem;
import com.sicklesathi.common.repository.PatientRepository;
import com.sicklesathi.common.repository.ReferralRepository;
import com.sicklesathi.common.repository.TaskRepository;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.RulesLoader;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
public class ReferralService {
    private final ReferralRepository referralRepository;
    private final PatientRepository patientRepository;
    private final TaskRepository taskRepository;
    private final RulesLoader rulesLoader;
    private final AuditService auditService;

    public ReferralService(
            ReferralRepository referralRepository,
            PatientRepository patientRepository,
            TaskRepository taskRepository,
            RulesLoader rulesLoader,
            AuditService auditService
    ) {
        this.referralRepository = referralRepository;
        this.patientRepository = patientRepository;
        this.taskRepository = taskRepository;
        this.rulesLoader = rulesLoader;
        this.auditService = auditService;
    }

    public Referral createReferral(String patientId, String reason, String notes, String actorUserId, String actorUsername) {
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));

        Referral referral = new Referral();
        referral.setPatientId(patientId);
        referral.setVillage(patient.getVillage());
        referral.setReason(reason);
        referral.setNotes(notes);
        referral.setStatus(Referral.Status.REFERRED);
        referral.setReferredAt(Instant.now());
        referral.setEscalated(false);
        referral.setCreatedBy(actorUsername);
        Referral saved = referralRepository.save(referral);

        // Create referral follow-up task
        TaskItem task = new TaskItem();
        task.setPatientId(patientId);
        task.setType(TaskItem.TYPE_REFERRAL_FOLLOWUP);
        task.setDueDate(LocalDate.now());
        task.setStatus(TaskItem.Status.OPEN);
        task.setAssignedTo(patient.getAssignedAsha() != null ? patient.getAssignedAsha() : actorUsername);
        task.setPriority("HIGH");
        task.setTitle("Follow up referral: " + reason);
        task.setNotes(notes);
        task.setReferralId(saved.getId());
        task.setCreatedAt(Instant.now());
        task.setUpdatedAt(Instant.now());
        taskRepository.save(task);

        auditService.log(actorUserId, "CREATE_REFERRAL", "referrals", saved.getId(), "patientId=" + patientId + ", reason=" + reason);
        return saved;
    }

    public Referral createAutoRedFlagReferralIfAbsent(Patient patient, String reason, String actorUserId, String actorUsername) {
        List<Referral> existing = referralRepository.findByPatientIdOrderByReferredAtDesc(patient.getId());
        boolean hasOpen = existing.stream().anyMatch(r -> r.getStatus() == Referral.Status.REFERRED || r.getStatus() == Referral.Status.REACHED || r.getStatus() == Referral.Status.ADMITTED);
        if (hasOpen) {
            return existing.get(0);
        }
        return createReferral(patient.getId(), "Refer Immediately: " + reason, "Auto-created by red flag rule check", actorUserId, actorUsername);
    }

    public Referral updateReferralStatus(String referralId, Referral.Status newStatus, String notes, String actorUserId) {
        Referral referral = referralRepository.findById(referralId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "REFERRAL_NOT_FOUND", "Referral not found"));

        referral.setStatus(newStatus);
        if (notes != null && !notes.isBlank()) {
            referral.setNotes(notes);
        }
        if (newStatus == Referral.Status.REACHED && referral.getReachedAt() == null) {
            referral.setReachedAt(Instant.now());
        }
        if (newStatus == Referral.Status.DISCHARGED || newStatus == Referral.Status.ADMITTED || newStatus == Referral.Status.REACHED) {
            referral.setEscalated(false);
        }

        // Check escalation rule if still REFERRED
        evaluateEscalationForReferral(referral, rulesLoader.getActiveRules());
        Referral saved = referralRepository.save(referral);

        if (newStatus == Referral.Status.DISCHARGED || newStatus == Referral.Status.REACHED) {
            taskRepository.findByReferralId(saved.getId()).ifPresent(t -> {
                if (newStatus == Referral.Status.DISCHARGED) {
                    t.setStatus(TaskItem.Status.DONE);
                }
                t.setUpdatedAt(Instant.now());
                taskRepository.save(t);
            });
        }

        auditService.log(actorUserId, "UPDATE_REFERRAL", "referrals", saved.getId(), "status=" + newStatus + ", escalated=" + saved.isEscalated());
        return saved;
    }

    @Scheduled(fixedDelay = 300000)
    public void escalateOverdueReferrals() {
        RulesConfig rules = rulesLoader.getActiveRules();
        List<Referral> pending = referralRepository.findByStatusOrderByReferredAtDesc(Referral.Status.REFERRED);
        for (Referral r : pending) {
            if (evaluateEscalationForReferral(r, rules)) {
                referralRepository.save(r);
            }
        }
    }

    public boolean evaluateEscalationForReferral(Referral referral, RulesConfig rules) {
        if (referral.getStatus() != Referral.Status.REFERRED || referral.getReferredAt() == null) {
            return false;
        }
        int thresholdHours = rules.getReferralEscalationHours() > 0 ? rules.getReferralEscalationHours() : 24;
        long hoursElapsed = Duration.between(referral.getReferredAt(), Instant.now()).toHours();
        if (hoursElapsed >= thresholdHours && !referral.isEscalated()) {
            referral.setEscalated(true);
            referral.setEscalatedAt(Instant.now());
            taskRepository.findByReferralId(referral.getId()).ifPresent(t -> {
                if (t.getStatus() == TaskItem.Status.OPEN) {
                    t.setStatus(TaskItem.Status.ESCALATED);
                    t.setPriority("URGENT");
                    t.setUpdatedAt(Instant.now());
                    taskRepository.save(t);
                }
            });
            return true;
        }
        return false;
    }
}
