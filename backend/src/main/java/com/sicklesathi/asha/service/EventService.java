package com.sicklesathi.asha.service;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.MlClientService;
import com.sicklesathi.common.service.RiskRuleEngine;
import com.sicklesathi.common.service.RulesLoader;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class EventService {
    private final PatientRepository patientRepository;
    private final PatientEventRepository eventRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final TaskRepository taskRepository;
    private final RulesLoader rulesLoader;
    private final RiskRuleEngine riskRuleEngine;
    private final MlClientService mlClientService;
    private final ReferralService referralService;
    private final AuditService auditService;

    public EventService(
            PatientRepository patientRepository,
            PatientEventRepository eventRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            TaskRepository taskRepository,
            RulesLoader rulesLoader,
            RiskRuleEngine riskRuleEngine,
            MlClientService mlClientService,
            ReferralService referralService,
            AuditService auditService
    ) {
        this.patientRepository = patientRepository;
        this.eventRepository = eventRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.taskRepository = taskRepository;
        this.rulesLoader = rulesLoader;
        this.riskRuleEngine = riskRuleEngine;
        this.mlClientService = mlClientService;
        this.referralService = referralService;
        this.auditService = auditService;
    }

    public record EventProcessResult(PatientEvent event, RiskSnapshot snapshot, boolean duplicate) {}

    public EventProcessResult recordEvent(AshaDtos.CreateEventRequest req, String actorUserId, String actorUsername) {
        // Idempotent deduplication for offline sync
        if (req.clientEventId() != null && !req.clientEventId().isBlank()) {
            Optional<PatientEvent> existing = eventRepository.findByClientEventId(req.clientEventId().trim());
            if (existing.isPresent()) {
                RiskSnapshot latest = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(req.patientId()).orElse(null);
                return new EventProcessResult(existing.get(), latest, true);
            }
        }

        Patient patient = patientRepository.findById(req.patientId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));

        PatientEvent event = new PatientEvent();
        event.setPatientId(patient.getId());
        event.setType(req.type().trim().toLowerCase());
        event.setEventDate(req.eventDate() != null ? req.eventDate() : LocalDate.now());
        event.setEnteredAt(Instant.now());
        event.setSeverity(req.severity());
        event.setMissedDoseReason(req.missedDoseReason());
        event.setRecordedBy(actorUsername);
        event.setSyncedFromOffline(req.syncedFromOffline());
        if (req.clientEventId() != null && !req.clientEventId().isBlank()) {
            event.setClientEventId(req.clientEventId().trim());
        }
        event.setFeverDays(req.feverDays());
        event.setMaxTempC(req.maxTempC());
        event.setYellowEyes(req.yellowEyes());
        event.setSeverePallor(req.severePallor());
        event.setRedFlagCodes(req.redFlagCodes() != null ? new ArrayList<>(req.redFlagCodes()) : new ArrayList<>());
        event.setNotes(req.notes());
        event.setDetails(req.details());

        PatientEvent saved = eventRepository.save(event);

        // Update patient's lastVisitDate when a visit event is recorded
        if (PatientEvent.TYPE_VISIT.equalsIgnoreCase(saved.getType())) {
            if (patient.getLastVisitDate() == null || saved.getEventDate().isAfter(patient.getLastVisitDate())) {
                patient.setLastVisitDate(saved.getEventDate());
                patientRepository.save(patient);
            }
        }

        auditService.log(
                actorUserId,
                "CREATE_EVENT",
                "events",
                saved.getId(),
                "patientId=" + patient.getId() + ", type=" + saved.getType() + ", offline=" + saved.isSyncedFromOffline()
        );

        RiskSnapshot snapshot = recomputeRiskAndTasks(patient, actorUserId, actorUsername);
        return new EventProcessResult(saved, snapshot, false);
    }

    public RiskSnapshot recomputeRiskAndTasks(Patient patient, String actorUserId, String actorUsername) {
        RulesConfig rules = rulesLoader.getActiveRules();
        List<PatientEvent> allEvents = eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(patient.getId());
        LocalDate today = LocalDate.now();

        RiskRuleEngine.ExtractedFeatures features = riskRuleEngine.extractFeatures(patient, allEvents, rules, today);
        RiskSnapshot snapshot = riskRuleEngine.evaluateFeatures(patient.getId(), features, rules);

        // ML second opinion (2s timeout, never changes level/red flags/tasks)
        RiskSnapshot.MlSecondOpinion mlOpinion = mlClientService.predictSecondOpinion(patient, features);
        snapshot.setMlSecondOpinion(mlOpinion);

        RiskSnapshot savedSnapshot = riskSnapshotRepository.save(snapshot);

        // Auto-create referral on RED_FLAG
        if (savedSnapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
            String reason = String.join("; ", savedSnapshot.getRedFlagReasons());
            referralService.createAutoRedFlagReferralIfAbsent(patient, reason, actorUserId, actorUsername);
        }

        // Update care-continuity tasks
        syncPatientTasks(patient, features, rules, today, actorUsername);
        return savedSnapshot;
    }

    public void syncPatientTasks(Patient patient, RiskRuleEngine.ExtractedFeatures features, RulesConfig rules, LocalDate today, String fallbackAssignee) {
        String assignee = patient.getAssignedAsha() != null ? patient.getAssignedAsha() : fallbackAssignee;

        // 1. Overdue visit (>30 days)
        if (features.daysSinceVisit() > rules.getOverdueVisitDays()) {
            ensureOpenTask(
                    patient.getId(),
                    TaskItem.TYPE_OVERDUE_VISIT,
                    today,
                    assignee,
                    features.daysSinceVisit() > rules.getSeverelyOverdueVisitDays() ? "HIGH" : "NORMAL",
                    "Overdue follow-up visit (" + features.daysSinceVisit() + " days)",
                    "Patient has not had a recorded follow-up visit in over " + rules.getOverdueVisitDays() + " days."
            );
        } else {
            closeOpenTask(patient.getId(), TaskItem.TYPE_OVERDUE_VISIT);
        }

        // 2. Missed dose follow-up
        if (features.missedDoses14d() >= 1) {
            ensureOpenTask(
                    patient.getId(),
                    TaskItem.TYPE_MISSED_DOSE,
                    today.plusDays(1),
                    assignee,
                    features.missedDoses14d() >= 2 ? "HIGH" : "NORMAL",
                    "Missed dose follow-up (" + features.missedDoses14d() + " in 14d)",
                    "Check supply/stockout or reminder barrier with family. Do not adjust dosing."
            );
        }

        // 3. CBC due every 2-3 months (~75 days) for patients on hydroxyurea
        if (patient.isOnHydroxyurea()) {
            long daysSinceCbc = patient.getLastCbcDate() == null ? 999 : ChronoUnit.DAYS.between(patient.getLastCbcDate(), today);
            if (daysSinceCbc >= rules.getCbcDueDays()) {
                ensureOpenTask(
                        patient.getId(),
                        TaskItem.TYPE_CBC_DUE,
                        today.plusDays(7),
                        assignee,
                        "NORMAL",
                        "Routine CBC check due at PHC",
                        "Last routine CBC record was " + (patient.getLastCbcDate() == null ? "not yet logged" : daysSinceCbc + " days ago") + "."
                );
            }
        }
    }

    private void ensureOpenTask(String patientId, String type, LocalDate dueDate, String assignedTo, String priority, String title, String notes) {
        Optional<TaskItem> existing = taskRepository.findFirstByPatientIdAndTypeAndStatusIn(
                patientId, type, List.of(TaskItem.Status.OPEN, TaskItem.Status.ESCALATED)
        );
        if (existing.isPresent()) {
            TaskItem t = existing.get();
            t.setTitle(title);
            t.setPriority(priority);
            t.setNotes(notes);
            t.setUpdatedAt(Instant.now());
            taskRepository.save(t);
            return;
        }
        TaskItem task = new TaskItem();
        task.setPatientId(patientId);
        task.setType(type);
        task.setDueDate(dueDate);
        task.setStatus(TaskItem.Status.OPEN);
        task.setAssignedTo(assignedTo);
        task.setPriority(priority);
        task.setTitle(title);
        task.setNotes(notes);
        task.setCreatedAt(Instant.now());
        task.setUpdatedAt(Instant.now());
        taskRepository.save(task);
    }

    private void closeOpenTask(String patientId, String type) {
        taskRepository.findFirstByPatientIdAndTypeAndStatusIn(
                patientId, type, List.of(TaskItem.Status.OPEN, TaskItem.Status.ESCALATED)
        ).ifPresent(t -> {
            t.setStatus(TaskItem.Status.DONE);
            t.setUpdatedAt(Instant.now());
            taskRepository.save(t);
        });
    }
}
