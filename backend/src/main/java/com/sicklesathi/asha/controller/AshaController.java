package com.sicklesathi.asha.controller;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.asha.service.EventService;
import com.sicklesathi.asha.service.ReferralService;
import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.CounselingService;
import com.sicklesathi.common.service.RulesLoader;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api")
public class AshaController {
    private final PatientRepository patientRepository;
    private final PatientEventRepository eventRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final TaskRepository taskRepository;
    private final ReferralRepository referralRepository;
    private final HouseholdRepository householdRepository;
    private final ConsentRepository consentRepository;
    private final CounselingSessionRepository counselingSessionRepository;
    private final EventService eventService;
    private final ReferralService referralService;
    private final CounselingService counselingService;
    private final RulesLoader rulesLoader;
    private final AuditService auditService;

    public AshaController(
            PatientRepository patientRepository,
            PatientEventRepository eventRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            TaskRepository taskRepository,
            ReferralRepository referralRepository,
            HouseholdRepository householdRepository,
            ConsentRepository consentRepository,
            CounselingSessionRepository counselingSessionRepository,
            EventService eventService,
            ReferralService referralService,
            CounselingService counselingService,
            RulesLoader rulesLoader,
            AuditService auditService
    ) {
        this.patientRepository = patientRepository;
        this.eventRepository = eventRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.taskRepository = taskRepository;
        this.referralRepository = referralRepository;
        this.householdRepository = householdRepository;
        this.consentRepository = consentRepository;
        this.counselingSessionRepository = counselingSessionRepository;
        this.eventService = eventService;
        this.referralService = referralService;
        this.counselingService = counselingService;
        this.rulesLoader = rulesLoader;
        this.auditService = auditService;
    }

    @GetMapping("/priority-list")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public List<AshaDtos.PriorityListItem> getPriorityList(
            @RequestParam(required = false) String village,
            @RequestParam(required = false) String riskLevel,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        List<Patient> patients;
        if (village != null && !village.isBlank()) {
            patients = "ALL".equalsIgnoreCase(village)
                    ? patientRepository.findAll()
                    : patientRepository.findByVillageIgnoreCase(village.trim());
        } else if (actor != null && "ASHA".equals(actor.role()) && actor.village() != null && !actor.village().isBlank()) {
            patients = patientRepository.findByVillageIgnoreCase(actor.village());
        } else {
            patients = patientRepository.findAll();
        }

        Map<String, Household> householdsById = new HashMap<>();
        for (Household h : householdRepository.findAll()) {
            householdsById.put(h.getId(), h);
        }

        List<AshaDtos.PriorityListItem> items = new ArrayList<>();
        for (Patient p : patients) {
            RiskSnapshot latest = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(p.getId()).orElse(null);
            RiskSnapshot.Level level = latest != null ? latest.getLevel() : RiskSnapshot.Level.LOW;

            if (riskLevel != null && !riskLevel.isBlank() && !"ALL".equalsIgnoreCase(riskLevel)) {
                if (!level.name().equalsIgnoreCase(riskLevel.trim())) {
                    continue;
                }
            }

            List<Referral> refs = referralRepository.findByPatientIdOrderByReferredAtDesc(p.getId());
            Referral activeRef = refs.stream()
                    .filter(r -> r.getStatus() != Referral.Status.DISCHARGED)
                    .findFirst()
                    .orElse(null);

            long openTasks = taskRepository.findByPatientIdOrderByDueDateAsc(p.getId()).stream()
                    .filter(t -> t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED)
                    .count();

            Household hh = p.getHouseholdId() != null ? householdsById.get(p.getHouseholdId()) : null;
            boolean hasUnscreenedSiblings = hh != null && hh.getUnscreenedMembers().stream()
                    .anyMatch(Household.Member::isSibling);

            items.add(new AshaDtos.PriorityListItem(
                    p.getId(),
                    p.getSyntheticId(),
                    p.getName(),
                    p.getAge(),
                    p.getSex(),
                    p.getVillage(),
                    p.getDistrict(),
                    p.isOnHydroxyurea(),
                    p.isPregnant(),
                    p.getTrimester(),
                    p.getLastVisitDate(),
                    p.getPhcPhone(),
                    level,
                    latest != null ? latest.getScore() : 0,
                    latest != null ? latest.getSummaryReason() : "No risk snapshot yet",
                    latest != null ? latest.getRedFlagMessage() : null,
                    latest != null ? latest.getRedFlagReasons() : List.of(),
                    latest != null ? latest.getFiredRules() : List.of(),
                    latest != null ? latest.getMlSecondOpinion() : null,
                    activeRef != null,
                    activeRef != null ? activeRef.getId() : null,
                    activeRef != null ? activeRef.getStatus().name() : null,
                    activeRef != null && activeRef.isEscalated(),
                    (int) openTasks,
                    hasUnscreenedSiblings
            ));
        }

        // RED_FLAG always first, then HIGH, MODERATE, LOW, then descending score
        items.sort(Comparator
                .comparingInt((AshaDtos.PriorityListItem i) -> levelRank(i.level()))
                .thenComparing(Comparator.comparingInt(AshaDtos.PriorityListItem::score).reversed())
                .thenComparing(AshaDtos.PriorityListItem::name));

        return items;
    }

    @GetMapping("/patients/{id}")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.PatientDetailResponse getPatient(@PathVariable String id) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));

        boolean geneticConsent = consentRepository
                .findTopByPatientIdAndPurposeOrderByGrantedAtDesc(p.getId(), "GENETIC_RESULTS")
                .map(Consent::isGranted)
                .orElse(false);

        RiskSnapshot latest = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(p.getId()).orElse(null);
        List<TaskItem> tasks = taskRepository.findByPatientIdOrderByDueDateAsc(p.getId());
        List<Referral> referrals = referralRepository.findByPatientIdOrderByReferredAtDesc(p.getId());
        List<Consent> consents = consentRepository.findByPatientIdOrderByGrantedAtDesc(p.getId());
        Household household = p.getHouseholdId() != null ? householdRepository.findById(p.getHouseholdId()).orElse(null) : null;
        RulesConfig rules = rulesLoader.getActiveRules();

        return new AshaDtos.PatientDetailResponse(
                p.getId(),
                p.getSyntheticId(),
                p.getName(),
                p.getAge(),
                p.getSex(),
                p.getVillage(),
                p.getDistrict(),
                geneticConsent ? p.getGenotype() : null,
                geneticConsent,
                p.isOnHydroxyurea(),
                p.isPregnant(),
                p.getTrimester(),
                p.getHouseholdId(),
                p.getLastVisitDate(),
                p.getLastCbcDate(),
                p.getPriorCrises12m(),
                p.getAbhaId(),
                p.getProvisionalId(),
                p.getPhcPhone(),
                latest,
                tasks,
                referrals,
                consents,
                household,
                rules.getDisclaimer()
        );
    }

    @GetMapping("/patients/{id}/timeline")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.TimelineResponse getPatientTimeline(@PathVariable String id) {
        patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        return new AshaDtos.TimelineResponse(
                id,
                eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id),
                riskSnapshotRepository.findByPatientIdOrderByComputedAtDesc(id)
        );
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public EventService.EventProcessResult createEvent(
            @Valid @RequestBody AshaDtos.CreateEventRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return eventService.recordEvent(req, actor.userId(), actor.username());
    }

    @PostMapping("/sync")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public AshaDtos.SyncBatchResponse syncEvents(
            @Valid @RequestBody AshaDtos.SyncBatchRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        int synced = 0;
        int duplicates = 0;
        int failed = 0;
        List<String> errors = new ArrayList<>();

        for (AshaDtos.CreateEventRequest ev : req.events()) {
            try {
                AshaDtos.CreateEventRequest offlineEv = new AshaDtos.CreateEventRequest(
                        ev.patientId(),
                        ev.type(),
                        ev.eventDate(),
                        ev.severity(),
                        ev.missedDoseReason(),
                        true,
                        ev.clientEventId(),
                        ev.feverDays(),
                        ev.maxTempC(),
                        ev.yellowEyes(),
                        ev.severePallor(),
                        ev.redFlagCodes(),
                        ev.notes()
                );
                EventService.EventProcessResult res = eventService.recordEvent(offlineEv, actor.userId(), actor.username());
                if (res.duplicate()) duplicates++;
                else synced++;
            } catch (Exception ex) {
                failed++;
                errors.add("Event " + (ev.clientEventId() != null ? ev.clientEventId() : ev.patientId()) + ": " + ex.getMessage());
            }
        }

        auditService.log(actor.userId(), "SYNC_BATCH", "events", "batch",
                "synced=" + synced + ", duplicates=" + duplicates + ", failed=" + failed);

        return new AshaDtos.SyncBatchResponse(synced, duplicates, failed, errors, getPriorityList(null, null, actor));
    }

    @GetMapping("/tasks")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public List<TaskItem> getTasks(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        List<TaskItem> all = "ASHA".equals(actor.role())
                ? taskRepository.findByAssignedToOrderByDueDateAsc(actor.username())
                : taskRepository.findAll();

        return all.stream()
                .filter(t -> status == null || status.isBlank() || "ALL".equalsIgnoreCase(status) || t.getStatus().name().equalsIgnoreCase(status))
                .filter(t -> type == null || type.isBlank() || "ALL".equalsIgnoreCase(type) || t.getType().equalsIgnoreCase(type))
                .toList();
    }

    @PatchMapping("/tasks/{id}")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public TaskItem updateTask(
            @PathVariable String id,
            @Valid @RequestBody AshaDtos.UpdateTaskRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        TaskItem task = taskRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found"));
        task.setStatus(req.status());
        if (req.notes() != null && !req.notes().isBlank()) {
            task.setNotes(req.notes());
        }
        task.setUpdatedAt(Instant.now());
        TaskItem saved = taskRepository.save(task);
        auditService.log(actor.userId(), "UPDATE_TASK", "tasks", saved.getId(), "status=" + req.status());
        return saved;
    }

    @GetMapping("/referrals")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public List<Referral> listReferrals(@AuthenticationPrincipal AuthenticatedUser actor) {
        if (actor != null && "ASHA".equals(actor.role()) && actor.village() != null && !actor.village().isBlank()) {
            return referralRepository.findByVillageIgnoreCaseOrderByReferredAtDesc(actor.village());
        }
        return referralRepository.findAllByOrderByReferredAtDesc();
    }

    @PostMapping("/referrals")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public Referral createReferral(
            @Valid @RequestBody AshaDtos.CreateReferralRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return referralService.createReferral(req.patientId(), req.reason(), req.notes(), actor.userId(), actor.username());
    }

    @PatchMapping("/referrals/{id}")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public Referral updateReferral(
            @PathVariable String id,
            @Valid @RequestBody AshaDtos.UpdateReferralRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return referralService.updateReferralStatus(id, req.status(), req.notes(), actor.userId());
    }

    @PostMapping("/counseling/calculate")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public AshaDtos.CounselingResponse calculateCounseling(
            @Valid @RequestBody AshaDtos.CounselingRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        if (!Boolean.TRUE.equals(req.consentPerson1()) || !Boolean.TRUE.equals(req.consentPerson2())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "CONSENT_REQUIRED",
                    "Both individuals must provide consent before calculating carrier inheritance probabilities."
            );
        }

        Map<String, Double> probs = counselingService.calculateProbabilities(req.status1(), req.status2());
        String explanation = counselingService.plainLanguageSummary(probs);

        CounselingSession session = new CounselingSession();
        session.setPerson1Id(req.person1Id());
        session.setPerson2Id(req.person2Id());
        session.setStatus1(req.status1().trim().toUpperCase());
        session.setStatus2(req.status2().trim().toUpperCase());
        session.setOutcomeProbabilities(probs);
        session.setReferredToCounselor(req.referToCounselor());
        session.setConsentPerson1(true);
        session.setConsentPerson2(true);
        session.setCreatedBy(actor.username());
        session.setCreatedAt(Instant.now());
        CounselingSession saved = counselingSessionRepository.save(session);

        auditService.log(actor.userId(), "COUNSELING_CALCULATE", "counseling_sessions", saved.getId(),
                "status1=" + saved.getStatus1() + ", status2=" + saved.getStatus2() + ", referred=" + saved.isReferredToCounselor());

        return new AshaDtos.CounselingResponse(
                saved.getId(),
                saved.getStatus1(),
                saved.getStatus2(),
                probs,
                explanation,
                saved.isReferredToCounselor(),
                saved.getCreatedAt()
        );
    }

    @GetMapping("/households")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public List<Household> getHouseholds(
            @RequestParam(required = false) String village,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        if (village != null && !village.isBlank() && !"ALL".equalsIgnoreCase(village)) {
            return householdRepository.findByVillageIgnoreCase(village.trim());
        }
        if (actor != null && "ASHA".equals(actor.role()) && actor.village() != null && !actor.village().isBlank()) {
            return householdRepository.findByVillageIgnoreCase(actor.village());
        }
        return householdRepository.findAll();
    }

    @PostMapping("/households")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public Household createHousehold(
            @RequestBody Household household,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        if (household.getVillage() == null || household.getVillage().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "village is required");
        }
        List<Household.Member> unscreened = household.getMembers().stream()
                .filter(m -> !"SCREENED".equalsIgnoreCase(m.getScreeningStatus()))
                .toList();
        household.setUnscreenedMembers(new ArrayList<>(unscreened));
        Household saved = householdRepository.save(household);
        auditService.log(actor.userId(), "CREATE_HOUSEHOLD", "households", saved.getId(), "village=" + saved.getVillage());
        return saved;
    }

    @GetMapping("/patients/{id}/pregnancy")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.PregnancyResponse getPregnancy(@PathVariable String id) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        return new AshaDtos.PregnancyResponse(p.getId(), p.isPregnant(), p.getTrimester());
    }

    @PutMapping("/patients/{id}/pregnancy")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN')")
    public AshaDtos.PregnancyResponse updatePregnancy(
            @PathVariable String id,
            @Valid @RequestBody AshaDtos.PregnancyUpdateRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        p.setPregnant(Boolean.TRUE.equals(req.isPregnant()));
        p.setTrimester(Boolean.TRUE.equals(req.isPregnant()) ? req.trimester() : null);
        patientRepository.save(p);
        auditService.log(actor.userId(), "UPDATE_PREGNANCY", "patients", p.getId(),
                "isPregnant=" + p.isPregnant() + ", trimester=" + p.getTrimester());
        return new AshaDtos.PregnancyResponse(p.getId(), p.isPregnant(), p.getTrimester());
    }

    private int levelRank(RiskSnapshot.Level level) {
        return switch (level) {
            case RED_FLAG -> 0;
            case HIGH -> 1;
            case MODERATE -> 2;
            case LOW -> 3;
        };
    }
}
