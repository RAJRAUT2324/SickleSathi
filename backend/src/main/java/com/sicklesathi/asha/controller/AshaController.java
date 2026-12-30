package com.sicklesathi.asha.controller;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.asha.service.EventService;
import com.sicklesathi.asha.service.PatientRegistrationValidator;
import com.sicklesathi.asha.service.ReferralService;
import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.CounselingService;
import com.sicklesathi.common.service.NameNormalizer;
import com.sicklesathi.common.service.RagClientService;
import com.sicklesathi.common.service.RulesLoader;
import com.sicklesathi.common.service.WeatherService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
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
    private final RagClientService ragClientService;
    private final AgentMessageRepository agentMessageRepository;
    private final WeatherService weatherService;
    private final UserRepository userRepository;
    private final boolean allowBroaderScope;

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
            AuditService auditService,
            RagClientService ragClientService,
            AgentMessageRepository agentMessageRepository,
            WeatherService weatherService,
            UserRepository userRepository,
            @Value("${sicklesathi.asha.allow-broader-scope:true}") boolean allowBroaderScope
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
        this.ragClientService = ragClientService;
        this.agentMessageRepository = agentMessageRepository;
        this.weatherService = weatherService;
        this.userRepository = userRepository;
        this.allowBroaderScope = allowBroaderScope;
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
                    null,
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

    @PostMapping("/patients")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','ASHA')")
    public AshaDtos.CreatePatientResponse createPatient(
            @Valid @RequestBody AshaDtos.CreatePatientRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        PatientRegistrationValidator.validate(req);

        String district = req.district().trim();
        String village = req.village().trim();

        // ASHA workers are restricted to registering patients in their own village
        boolean isAsha = actor != null && "ASHA".equals(actor.role());
        if (isAsha && actor.village() != null && !actor.village().isBlank()
                && !actor.village().trim().equalsIgnoreCase(village)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "VILLAGE_SCOPE_DENIED",
                    "ASHA users can only register patients in their assigned village (" + actor.village() + ")."
            );
        }

        String sex = req.sex().trim().toUpperCase(Locale.ROOT);
        String genotype = PatientRegistrationValidator.normalizeGenotype(req.genotype());
        boolean geneticConsent = Boolean.TRUE.equals(req.geneticConsentGranted());
        String source = isAsha ? "ASHA_ENTRY" : "ADMIN_ENTRY";

        String syntheticId = generateNextSyntheticId();
        String provisionalId = (req.provisionalId() != null && !req.provisionalId().isBlank())
                ? req.provisionalId().trim()
                : generateNextProvisionalId();
        String abhaId = (req.abhaId() != null && !req.abhaId().isBlank()) ? req.abhaId().trim() : null;
        String phone = (req.phone() != null && !req.phone().isBlank()) ? req.phone().trim() : null;
        String assignedAsha = (req.assignedAsha() != null && !req.assignedAsha().isBlank())
                ? req.assignedAsha().trim()
                : (isAsha && actor != null ? actor.username() : null);

        // Resolve or create household
        String resolvedHouseholdId = null;
        Household targetHousehold = null;
        if (req.householdId() != null && !req.householdId().isBlank()) {
            targetHousehold = householdRepository.findById(req.householdId().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "HOUSEHOLD_NOT_FOUND", "Selected household not found."));
            resolvedHouseholdId = targetHousehold.getId();
        } else if (req.newHousehold() != null && req.newHousehold().headName() != null && !req.newHousehold().headName().isBlank()) {
            Household hh = new Household();
            hh.setHeadName(req.newHousehold().headName().trim());
            hh.setVillage(req.newHousehold().village() != null && !req.newHousehold().village().isBlank()
                    ? req.newHousehold().village().trim() : village);
            hh.setDistrict(req.newHousehold().district() != null && !req.newHousehold().district().isBlank()
                    ? req.newHousehold().district().trim() : district);
            targetHousehold = householdRepository.save(hh);
            resolvedHouseholdId = targetHousehold.getId();
        }

        Patient p = new Patient();
        p.setSyntheticId(syntheticId);
        p.setName(req.name().trim());
        p.setAge(req.age());
        p.setSex(sex);
        p.setDistrict(district);
        p.setVillage(village);
        p.setPhc(req.phc() != null && !req.phc().isBlank() ? req.phc().trim() : village + " PHC");
        p.setPhone(phone);
        p.setGenotype(genotype);
        p.setOnHydroxyurea(Boolean.TRUE.equals(req.onHydroxyurea()));
        p.setPregnant(Boolean.TRUE.equals(req.isPregnant()));
        p.setPriorCrises12m(req.priorCrises12m() != null ? req.priorCrises12m() : 0);
        p.setLastVisitDate(req.lastVisitDate());
        p.setAbhaId(abhaId);
        p.setProvisionalId(provisionalId);
        p.setHouseholdId(resolvedHouseholdId);
        p.setFamilyUnitId(resolvedHouseholdId);
        p.setAssignedAsha(assignedAsha);
        p.setPhoneticKey(NameNormalizer.phoneticKey(req.name()));
        p.setSource(source);
        p.setSyncVersion(1L);
        p.setClientUpdatedAt(Instant.now());

        Patient saved = patientRepository.save(p);

        // Link newly registered patient into the household members list
        if (targetHousehold != null) {
            Household.Member member = new Household.Member(
                    "M-" + saved.getSyntheticId(),
                    saved.getName(),
                    "Registered Patient",
                    saved.getAge(),
                    saved.getSex(),
                    "Unknown".equals(genotype) ? "PENDING" : "SCREENED",
                    saved.getId(),
                    false
            );
            List<Household.Member> members = targetHousehold.getMembers() != null
                    ? new ArrayList<>(targetHousehold.getMembers()) : new ArrayList<>();
            members.add(member);
            targetHousehold.setMembers(members);
            householdRepository.save(targetHousehold);
        }

        // Save both consent records (required CARE_TRACKING + optional GENETIC_RESULTS)
        String recordedBy = actor != null ? actor.username() : "system";
        Instant now = Instant.now();

        Consent careConsent = new Consent();
        careConsent.setPatientId(saved.getId());
        careConsent.setPurpose("CARE_TRACKING");
        careConsent.setGranted(true);
        careConsent.setGrantedAt(now);
        careConsent.setRecordedBy(recordedBy);
        consentRepository.save(careConsent);

        Consent geneticConsentDoc = new Consent();
        geneticConsentDoc.setPatientId(saved.getId());
        geneticConsentDoc.setPurpose("GENETIC_RESULTS");
        geneticConsentDoc.setGranted(geneticConsent);
        geneticConsentDoc.setGrantedAt(now);
        geneticConsentDoc.setRecordedBy(recordedBy);
        consentRepository.save(geneticConsentDoc);

        // Create initial risk snapshot and tasks through existing EventService
        RiskSnapshot snapshot = eventService.recomputeRiskAndTasks(
                saved,
                actor != null ? actor.userId() : "system",
                recordedBy
        );
        int tasksCreated = taskRepository.findByPatientIdOrderByDueDateAsc(saved.getId()).size();

        auditService.log(
                actor != null ? actor.userId() : "system",
                "CREATE_PATIENT",
                "patients",
                saved.getId(),
                "syntheticId=" + saved.getSyntheticId()
                        + ", source=" + source
                        + ", village=" + saved.getVillage()
                        + ", district=" + saved.getDistrict()
                        + ", careConsent=true, geneticConsent=" + geneticConsent
        );

        return new AshaDtos.CreatePatientResponse(
                saved.getId(),
                saved.getSyntheticId(),
                saved.getProvisionalId(),
                saved.getAbhaId(),
                saved.getName(),
                saved.getAge(),
                saved.getSex(),
                saved.getDistrict(),
                saved.getVillage(),
                saved.getPhc(),
                saved.getHouseholdId(),
                saved.getAssignedAsha(),
                geneticConsent ? saved.getGenotype() : null,
                geneticConsent,
                true,
                saved.isOnHydroxyurea(),
                saved.isPregnant(),
                saved.getPriorCrises12m(),
                saved.getLastVisitDate(),
                saved.getSource(),
                snapshot != null ? snapshot.getLevel() : RiskSnapshot.Level.LOW,
                snapshot != null ? snapshot.getScore() : 0,
                tasksCreated
        );
    }

    @GetMapping("/users/asha")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','ASHA')")
    public List<AshaDtos.AshaUserOptionDto> listAshaUsers(
            @RequestParam(required = false) String village,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        List<User> users;
        if (village != null && !village.isBlank() && !"ALL".equalsIgnoreCase(village)) {
            users = userRepository.findByRoleAndVillageIgnoreCase(User.Role.ASHA, village.trim());
        } else if (actor != null && "ASHA".equals(actor.role()) && actor.village() != null && !actor.village().isBlank()) {
            users = userRepository.findByRoleAndVillageIgnoreCase(User.Role.ASHA, actor.village());
        } else {
            users = userRepository.findByRole(User.Role.ASHA);
        }
        return users.stream()
                .map(u -> new AshaDtos.AshaUserOptionDto(
                        u.getId(), u.getUsername(), u.getName(), u.getVillage(), u.getDistrict(), u.getPhc()
                ))
                .toList();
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
                null,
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
                rules.getDisclaimer(),
                p.getPhc(),
                p.getVaccinations() != null ? p.getVaccinations() : List.of()
        );
    }

    @GetMapping("/patients")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.PagedPatientsResponse searchPatients(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String district,
            @RequestParam(required = false) String village,
            @RequestParam(required = false) String risk,
            @RequestParam(required = false) String genotype,
            @RequestParam(required = false) Boolean pregnant,
            @RequestParam(required = false) Boolean overdue,
            @RequestParam(defaultValue = "risk") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "MY_VILLAGE") String scope,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        String effectiveScope = resolveScope(scope, actor);
        List<Patient> scopedPatients = loadScopedPatients(effectiveScope, actor);

        boolean isBroader = actor != null && "ASHA".equals(actor.role()) && !"MY_VILLAGE".equals(effectiveScope);
        if (isBroader) {
            auditService.log(actor.userId(), "BROADER_SCOPE_READ", "patients", effectiveScope,
                    "q=" + (q == null ? "" : q) + ", district=" + (district == null ? "" : district) + ", village=" + (village == null ? "" : village));
        }

        RulesConfig rules = rulesLoader.getActiveRules();
        LocalDate today = LocalDate.now();
        int overdueDays = rules.getOverdueVisitDays() > 0 ? rules.getOverdueVisitDays() : 30;
        String needle = q != null ? q.trim().toLowerCase(Locale.ROOT) : "";

        Map<String, RiskSnapshot> latestByPatient = loadLatestSnapshots();
        Map<String, Integer> openTasksByPatient = loadOpenTaskCounts();
        Set<String> activeRefPatients = loadActiveReferralPatientIds();
        Set<String> geneticConsentPatients = loadGeneticConsentPatientIds();

        List<AshaDtos.PatientListItemDto> filtered = new ArrayList<>();
        for (Patient p : scopedPatients) {
            if (district != null && !district.isBlank() && !"ALL".equalsIgnoreCase(district)
                    && (p.getDistrict() == null || !p.getDistrict().equalsIgnoreCase(district.trim()))) {
                continue;
            }
            if (village != null && !village.isBlank() && !"ALL".equalsIgnoreCase(village)
                    && (p.getVillage() == null || !p.getVillage().equalsIgnoreCase(village.trim()))) {
                continue;
            }
            if (Boolean.TRUE.equals(pregnant) && !p.isPregnant()) {
                continue;
            }

            boolean consentGranted = geneticConsentPatients.contains(p.getId());
            if (genotype != null && !genotype.isBlank() && !"ALL".equalsIgnoreCase(genotype)) {
                if (!consentGranted || p.getGenotype() == null || !p.getGenotype().equalsIgnoreCase(genotype.trim())) {
                    continue;
                }
            }

            if (!needle.isEmpty()) {
                boolean matches = containsIgnoreCase(p.getName(), needle)
                        || containsIgnoreCase(p.getSyntheticId(), needle)
                        || containsIgnoreCase(p.getAbhaId(), needle)
                        || containsIgnoreCase(p.getProvisionalId(), needle);
                if (!matches) continue;
            }

            RiskSnapshot snap = latestByPatient.get(p.getId());
            RiskSnapshot.Level level = snap != null && snap.getLevel() != null ? snap.getLevel() : RiskSnapshot.Level.LOW;
            if (risk != null && !risk.isBlank() && !"ALL".equalsIgnoreCase(risk)
                    && !level.name().equalsIgnoreCase(risk.trim())) {
                continue;
            }

            LocalDate nextDue = p.getLastVisitDate() != null ? p.getLastVisitDate().plusDays(overdueDays) : today;
            boolean isOverdue = p.getLastVisitDate() == null || ChronoUnit.DAYS.between(p.getLastVisitDate(), today) > overdueDays;
            if (Boolean.TRUE.equals(overdue) && !isOverdue) {
                continue;
            }

            filtered.add(new AshaDtos.PatientListItemDto(
                    p.getId(),
                    p.getSyntheticId(),
                    p.getName(),
                    p.getAge(),
                    p.getSex(),
                    p.getVillage(),
                    p.getDistrict(),
                    p.getPhc(),
                    consentGranted ? p.getGenotype() : null,
                    consentGranted,
                    p.isOnHydroxyurea(),
                    p.isPregnant(),
                    null,
                    p.getLastVisitDate(),
                    nextDue,
                    isOverdue,
                    level,
                    snap != null ? snap.getScore() : 0,
                    snap != null ? snap.getSummaryReason() : "No risk snapshot yet",
                    p.getAbhaId(),
                    p.getProvisionalId(),
                    openTasksByPatient.getOrDefault(p.getId(), 0),
                    activeRefPatients.contains(p.getId())
            ));
        }

        Comparator<AshaDtos.PatientListItemDto> cmp = switch (sort == null ? "risk" : sort.toLowerCase(Locale.ROOT)) {
            case "name" -> Comparator.comparing(AshaDtos.PatientListItemDto::name, String.CASE_INSENSITIVE_ORDER);
            case "age" -> Comparator.comparingInt(AshaDtos.PatientListItemDto::age).reversed();
            case "last_visit" -> Comparator.comparing(
                    AshaDtos.PatientListItemDto::lastVisitDate,
                    Comparator.nullsFirst(Comparator.naturalOrder())
            );
            case "next_due" -> Comparator.comparing(
                    AshaDtos.PatientListItemDto::nextDueDate,
                    Comparator.nullsFirst(Comparator.naturalOrder())
            );
            default -> Comparator
                    .comparingInt((AshaDtos.PatientListItemDto i) -> levelRank(i.level()))
                    .thenComparing(Comparator.comparingInt(AshaDtos.PatientListItemDto::score).reversed())
                    .thenComparing(AshaDtos.PatientListItemDto::name, String.CASE_INSENSITIVE_ORDER);
        };
        filtered.sort(cmp);

        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        int total = filtered.size();
        int totalPages = (int) Math.ceil((double) total / safeSize);
        int from = Math.min(safePage * safeSize, total);
        int to = Math.min(from + safeSize, total);

        return new AshaDtos.PagedPatientsResponse(
                filtered.subList(from, to),
                total,
                safePage,
                safeSize,
                totalPages,
                effectiveScope,
                allowBroaderScope,
                isBroader
        );
    }

    @GetMapping("/districts")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public List<AshaDtos.DistrictSummaryDto> getDistricts(
            @RequestParam(defaultValue = "MY_VILLAGE") String scope,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        String effectiveScope = resolveScope(scope, actor);
        List<Patient> patients = loadScopedPatients(effectiveScope, actor);

        if (actor != null && "ASHA".equals(actor.role()) && !"MY_VILLAGE".equals(effectiveScope)) {
            auditService.log(actor.userId(), "BROADER_SCOPE_READ", "districts", effectiveScope, "count=" + patients.size());
        }

        RulesConfig rules = rulesLoader.getActiveRules();
        LocalDate today = LocalDate.now();
        int overdueDays = rules.getOverdueVisitDays() > 0 ? rules.getOverdueVisitDays() : 30;
        Map<String, RiskSnapshot> latestByPatient = loadLatestSnapshots();

        Map<String, Map<String, long[]>> agg = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for (Patient p : patients) {
            String d = p.getDistrict() != null && !p.getDistrict().isBlank() ? p.getDistrict() : "Unknown";
            String v = p.getVillage() != null && !p.getVillage().isBlank() ? p.getVillage() : "Unknown";
            long[] counts = agg.computeIfAbsent(d, k -> new TreeMap<>(String.CASE_INSENSITIVE_ORDER))
                    .computeIfAbsent(v, k -> new long[4]); // [total, redFlags, highRisk, overdue]
            counts[0]++;
            RiskSnapshot snap = latestByPatient.get(p.getId());
            if (snap != null && snap.getLevel() == RiskSnapshot.Level.RED_FLAG) counts[1]++;
            else if (snap != null && snap.getLevel() == RiskSnapshot.Level.HIGH) counts[2]++;
            boolean isOverdue = p.getLastVisitDate() == null || ChronoUnit.DAYS.between(p.getLastVisitDate(), today) > overdueDays;
            if (isOverdue) counts[3]++;
        }

        List<AshaDtos.DistrictSummaryDto> result = new ArrayList<>();
        for (Map.Entry<String, Map<String, long[]>> dEntry : agg.entrySet()) {
            long dTotal = 0, dRed = 0, dHigh = 0, dOver = 0;
            List<AshaDtos.VillageCountDto> villages = new ArrayList<>();
            for (Map.Entry<String, long[]> vEntry : dEntry.getValue().entrySet()) {
                long[] c = vEntry.getValue();
                dTotal += c[0];
                dRed += c[1];
                dHigh += c[2];
                dOver += c[3];
                villages.add(new AshaDtos.VillageCountDto(vEntry.getKey(), dEntry.getKey(), c[0], c[1], c[2], c[3]));
            }
            result.add(new AshaDtos.DistrictSummaryDto(dEntry.getKey(), dTotal, dRed, dHigh, dOver, villages));
        }
        return result;
    }

    @GetMapping("/today-summary")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.TodaySummaryDto getTodaySummary(@AuthenticationPrincipal AuthenticatedUser actor) {
        String village = (actor != null && actor.village() != null && !actor.village().isBlank()) ? actor.village() : "Wardha";
        List<Patient> patients = (actor != null && "ASHA".equals(actor.role()))
                ? patientRepository.findByVillageIgnoreCase(village)
                : patientRepository.findAll();

        Map<String, RiskSnapshot> latestByPatient = loadLatestSnapshots();
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);
        long referNow = 0;
        long highRisk = 0;
        Set<String> villagePatientIds = new HashSet<>();

        for (Patient p : patients) {
            villagePatientIds.add(p.getId());
            RiskSnapshot s = latestByPatient.get(p.getId());
            if (s != null && s.getLevel() == RiskSnapshot.Level.RED_FLAG) referNow++;
            else if (s != null && s.getLevel() == RiskSnapshot.Level.HIGH) highRisk++;
        }

        long dueToday = taskRepository.findAll().stream()
                .filter(t -> villagePatientIds.contains(t.getPatientId()))
                .filter(t -> t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED)
                .filter(t -> t.getDueDate() != null && !t.getDueDate().isAfter(today))
                .count();

        long visitsThisMonth = eventRepository.findAll().stream()
                .filter(e -> villagePatientIds.contains(e.getPatientId()))
                .filter(e -> PatientEvent.TYPE_VISIT.equalsIgnoreCase(e.getType()))
                .filter(e -> e.getEventDate() != null && !e.getEventDate().isBefore(monthStart) && !e.getEventDate().isAfter(today))
                .count();

        return new AshaDtos.TodaySummaryDto(referNow, highRisk, dueToday, visitsThisMonth, village, today);
    }

    @GetMapping("/patients/{id}/schedule")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.VisitsScheduleResponse getPatientSchedule(@PathVariable String id) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        RulesConfig rules = rulesLoader.getActiveRules();
        LocalDate today = LocalDate.now();
        int visitInterval = rules.getOverdueVisitDays() > 0 ? rules.getOverdueVisitDays() : 30;
        int cbcInterval = rules.getCbcDueDays() > 0 ? rules.getCbcDueDays() : 75;
        int vacInterval = rules.getVaccineIntervalDays() > 0 ? rules.getVaccineIntervalDays() : 365;

        List<PatientEvent> visits = eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id).stream()
                .filter(e -> (PatientEvent.TYPE_VISIT.equalsIgnoreCase(e.getType())
                        || PatientEvent.TYPE_DOCTOR_VISIT.equalsIgnoreCase(e.getType()))
                        && e.getEventDate() != null)
                .toList();

        // Monthly counts for last 12 months
        YearMonth currentYm = YearMonth.from(today);
        Map<YearMonth, Integer> monthBuckets = new LinkedHashMap<>();
        for (int i = 11; i >= 0; i--) {
            monthBuckets.put(currentYm.minusMonths(i), 0);
        }
        for (PatientEvent v : visits) {
            YearMonth ym = YearMonth.from(v.getEventDate());
            if (monthBuckets.containsKey(ym)) {
                monthBuckets.put(ym, monthBuckets.get(ym) + 1);
            }
        }
        int total12m = 0;
        List<AshaDtos.MonthlyVisitCount> monthlyCounts = new ArrayList<>();
        for (Map.Entry<YearMonth, Integer> e : monthBuckets.entrySet()) {
            total12m += e.getValue();
            String label = e.getKey().getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
            monthlyCounts.add(new AshaDtos.MonthlyVisitCount(e.getKey().toString(), label, e.getValue()));
        }
        int visitsThisMonth = monthBuckets.getOrDefault(currentYm, 0);
        double avgPerMonth = Math.round((total12m / 12.0) * 10.0) / 10.0;

        // Longest gap between consecutive visits (and current gap)
        List<LocalDate> sortedDates = visits.stream()
                .map(PatientEvent::getEventDate)
                .distinct()
                .sorted()
                .toList();
        long longestGap = 0;
        for (int i = 1; i < sortedDates.size(); i++) {
            longestGap = Math.max(longestGap, ChronoUnit.DAYS.between(sortedDates.get(i - 1), sortedDates.get(i)));
        }
        if (p.getLastVisitDate() != null) {
            longestGap = Math.max(longestGap, ChronoUnit.DAYS.between(p.getLastVisitDate(), today));
        }

        // Upcoming schedule computed strictly from docs/rules.json intervals
        List<AshaDtos.UpcomingScheduleItem> upcoming = new ArrayList<>();
        LocalDate nextVisitDue = p.getLastVisitDate() != null ? p.getLastVisitDate().plusDays(visitInterval) : today;
        upcoming.add(buildScheduleItem("next_visit", "Next follow-up visit", nextVisitDue, today, visitInterval));

        if (p.isOnHydroxyurea()) {
            LocalDate cbcDue = p.getLastCbcDate() != null ? p.getLastCbcDate().plusDays(cbcInterval) : today;
            upcoming.add(buildScheduleItem("cbc_due", "Routine CBC check", cbcDue, today, cbcInterval));
        }

        // Include doctor-scheduled follow-up dates from DOCTOR_VISIT events
        visits.stream()
                .filter(v -> PatientEvent.TYPE_DOCTOR_VISIT.equalsIgnoreCase(v.getType())
                        && v.getDetails() != null && v.getDetails().get("nextFollowUpDate") != null)
                .findFirst()
                .ifPresent(dv -> {
                    try {
                        LocalDate docDue = LocalDate.parse(String.valueOf(dv.getDetails().get("nextFollowUpDate")));
                        String docName = dv.getRecordedBy() != null ? dv.getRecordedBy() : "Doctor";
                        upcoming.add(buildScheduleItem("doctor_followup", "Follow-up added by Dr. " + docName, docDue, today, visitInterval));
                    } catch (Exception ignored) {}
                });

        if (p.getVaccinations() != null) {
            int idx = 0;
            for (Patient.VaccinationRecord vr : p.getVaccinations()) {
                LocalDate due = vr.getNextDueDate() != null
                        ? vr.getNextDueDate()
                        : (vr.getDate() != null ? vr.getDate().plusDays(vacInterval) : today);
                upcoming.add(buildScheduleItem("vaccine_" + idx++, vr.getName(), due, today, vacInterval));
            }
        }

        return new AshaDtos.VisitsScheduleResponse(
                p.getId(),
                visitsThisMonth,
                avgPerMonth,
                longestGap,
                monthlyCounts,
                upcoming,
                visits
        );
    }

    @GetMapping("/patients/{id}/risk-assessment")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.RiskAssessmentResponse getRiskAssessment(
            @PathVariable String id,
            @RequestParam(defaultValue = "en") String lang
    ) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        RulesConfig rules = rulesLoader.getActiveRules();
        RiskSnapshot latest = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(id)
                .orElseGet(() -> {
                    RiskSnapshot empty = new RiskSnapshot();
                    empty.setPatientId(id);
                    empty.setLevel(RiskSnapshot.Level.LOW);
                    empty.setScore(0);
                    empty.setRulesVersion(rules.getVersion());
                    empty.setComputedAt(Instant.now());
                    return empty;
                });

        WeatherService.WeatherContextDto weather = weatherService.getWeatherContext(p.getDistrict(), p.getVillage());
        List<PatientEvent> recentEvents = eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id);
        RiskSnapshot.RagExplanation explanation = ragClientService.getOrComputeExplanation(p, latest, rules, lang, weather, recentEvents);
        String comparisonStatus = ragClientService.computeMlComparisonStatus(latest);

        // Last cached ML snapshot timestamp in MongoDB (if any snapshot ever stored mlSecondOpinion)
        Instant lastMlComputedAt = riskSnapshotRepository.findByPatientIdOrderByComputedAtDesc(id).stream()
                .filter(s -> s.getMlSecondOpinion() != null && s.getComputedAt() != null)
                .map(RiskSnapshot::getComputedAt)
                .findFirst()
                .orElse(null);

        return new AshaDtos.RiskAssessmentResponse(
                p.getId(),
                latest.getLevel(),
                latest.getScore(),
                latest.getRedFlagMessage(),
                latest.getRedFlagReasons() != null ? latest.getRedFlagReasons() : List.of(),
                latest.getFiredRules() != null ? latest.getFiredRules() : List.of(),
                latest.getRulesVersion(),
                rules.getDisclaimer(),
                rules.getThresholds(),
                latest.getMlSecondOpinion(),
                explanation,
                comparisonStatus,
                lastMlComputedAt,
                weather
        );
    }

    @GetMapping("/weather")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public WeatherService.WeatherContextDto getWeather(
            @RequestParam(required = false) String district,
            @RequestParam(required = false) String village,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        String d = (district != null && !district.isBlank()) ? district : (actor != null ? actor.district() : "Wardha");
        String v = (village != null && !village.isBlank()) ? village : (actor != null ? actor.village() : d);
        return weatherService.getWeatherContext(d, v);
    }

    @PostMapping("/patients/{id}/agent/ask")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public AshaDtos.AgentMessageDto askPatientAgent(
            @PathVariable String id,
            @Valid @RequestBody AshaDtos.AgentAskRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        List<PatientEvent> recentEvents = eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id);
        List<TaskItem> tasks = taskRepository.findByPatientIdOrderByDueDateAsc(id);
        RiskSnapshot latest = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(id).orElse(null);
        WeatherService.WeatherContextDto weather = weatherService.getWeatherContext(p.getDistrict(), p.getVillage());

        String askedBy = actor != null ? actor.username() : "asha";
        String lang = req.lang() != null ? req.lang() : "en";
        AgentMessage saved = ragClientService.askPatientAgent(p, recentEvents, tasks, latest, req.question(), lang, askedBy, weather);
        if (actor != null) {
            auditService.log(actor.userId(), "AGENT_ASK", "agent_messages", saved.getId(), "patientId=" + id + ", lang=" + lang);
        }
        return toAgentDto(saved);
    }

    @GetMapping("/patients/{id}/agent/messages")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public List<AshaDtos.AgentMessageDto> getAgentMessages(@PathVariable String id) {
        patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        return agentMessageRepository.findTop30ByPatientIdOrderByCreatedAtDesc(id).stream()
                .map(this::toAgentDto)
                .toList();
    }

    private AshaDtos.AgentMessageDto toAgentDto(AgentMessage m) {
        return new AshaDtos.AgentMessageDto(
                m.getId(),
                m.getPatientId(),
                m.getAskedBy(),
                m.getQuestion(),
                m.getAnswer(),
                m.getCitations() != null ? m.getCitations() : List.of(),
                m.getLanguage(),
                m.getSourceMode(),
                m.getDisclaimer(),
                m.isNoGuidelineMatch(),
                m.getCreatedAt()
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
                        ev.notes(),
                        ev.details()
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
    @PreAuthorize("hasAnyRole('ASHA','DOCTOR','ADMIN')")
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
    @PreAuthorize("hasAnyRole('ASHA','DOCTOR','ADMIN')")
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
        return new AshaDtos.PregnancyResponse(p.getId(), p.isPregnant(), null);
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
        patientRepository.save(p);
        auditService.log(actor.userId(), "UPDATE_PREGNANCY_CONTEXT", "patients", p.getId(),
                "isPregnant=" + p.isPregnant());
        return new AshaDtos.PregnancyResponse(p.getId(), p.isPregnant(), null);
    }

    private int levelRank(RiskSnapshot.Level level) {
        return switch (level) {
            case RED_FLAG -> 0;
            case HIGH -> 1;
            case MODERATE -> 2;
            case LOW -> 3;
        };
    }

    private String resolveScope(String requestedScope, AuthenticatedUser actor) {
        String s = requestedScope == null ? "MY_VILLAGE" : requestedScope.trim().toUpperCase(Locale.ROOT);
        if (actor != null && !"ASHA".equals(actor.role())) {
            return switch (s) {
                case "MY_VILLAGE", "MY_DISTRICT", "ALL_DISTRICTS" -> s;
                default -> "ALL_DISTRICTS";
            };
        }
        if (!allowBroaderScope) {
            return "MY_VILLAGE";
        }
        return switch (s) {
            case "MY_DISTRICT" -> "MY_DISTRICT";
            case "ALL_DISTRICTS" -> "ALL_DISTRICTS";
            default -> "MY_VILLAGE";
        };
    }

    private List<Patient> loadScopedPatients(String effectiveScope, AuthenticatedUser actor) {
        if ("ALL_DISTRICTS".equals(effectiveScope) || actor == null) {
            return patientRepository.findAll();
        }
        if ("MY_DISTRICT".equals(effectiveScope)) {
            String district = actor.district();
            if (district != null && !district.isBlank()) {
                return patientRepository.findByDistrictIgnoreCase(district);
            }
            return patientRepository.findAll();
        }
        String village = actor.village();
        if (village != null && !village.isBlank()) {
            return patientRepository.findByVillageIgnoreCase(village);
        }
        return patientRepository.findAll();
    }

    private Map<String, RiskSnapshot> loadLatestSnapshots() {
        Map<String, RiskSnapshot> latest = new HashMap<>();
        for (RiskSnapshot s : riskSnapshotRepository.findAll()) {
            RiskSnapshot existing = latest.get(s.getPatientId());
            if (existing == null || (s.getComputedAt() != null
                    && (existing.getComputedAt() == null || s.getComputedAt().isAfter(existing.getComputedAt())))) {
                latest.put(s.getPatientId(), s);
            }
        }
        return latest;
    }

    private Map<String, Integer> loadOpenTaskCounts() {
        Map<String, Integer> counts = new HashMap<>();
        for (TaskItem t : taskRepository.findAll()) {
            if (t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED) {
                counts.merge(t.getPatientId(), 1, Integer::sum);
            }
        }
        return counts;
    }

    private Set<String> loadActiveReferralPatientIds() {
        Set<String> ids = new HashSet<>();
        for (Referral r : referralRepository.findAll()) {
            if (r.getStatus() != Referral.Status.DISCHARGED) {
                ids.add(r.getPatientId());
            }
        }
        return ids;
    }

    private Set<String> loadGeneticConsentPatientIds() {
        Map<String, Consent> latest = new HashMap<>();
        for (Consent c : consentRepository.findAll()) {
            if (!"GENETIC_RESULTS".equalsIgnoreCase(c.getPurpose())) continue;
            Consent existing = latest.get(c.getPatientId());
            if (existing == null || (c.getGrantedAt() != null
                    && (existing.getGrantedAt() == null || c.getGrantedAt().isAfter(existing.getGrantedAt())))) {
                latest.put(c.getPatientId(), c);
            }
        }
        Set<String> granted = new HashSet<>();
        for (Map.Entry<String, Consent> e : latest.entrySet()) {
            if (e.getValue().isGranted()) granted.add(e.getKey());
        }
        return granted;
    }

    private boolean containsIgnoreCase(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }

    private String generateNextSyntheticId() {
        int maxNum = 0;
        for (Patient existing : patientRepository.findAll()) {
            String sid = existing.getSyntheticId();
            if (sid != null && sid.startsWith("SYN-")) {
                try {
                    maxNum = Math.max(maxNum, Integer.parseInt(sid.substring(4)));
                } catch (NumberFormatException ignored) {}
            }
        }
        String candidate = String.format("SYN-%03d", maxNum + 1);
        while (patientRepository.findBySyntheticId(candidate).isPresent()) {
            maxNum++;
            candidate = String.format("SYN-%03d", maxNum + 1);
        }
        return candidate;
    }

    private String generateNextProvisionalId() {
        int seq = 1000 + (int) patientRepository.count() + 1;
        String suffix = Long.toString(System.currentTimeMillis() % 10000);
        return String.format("PROV-%d-%s", seq, suffix);
    }

    private AshaDtos.UpcomingScheduleItem buildScheduleItem(String key, String title, LocalDate dueDate, LocalDate today, int intervalDays) {
        long daysDelta = ChronoUnit.DAYS.between(today, dueDate);
        String status;
        if (daysDelta < 0) status = "OVERDUE";
        else if (daysDelta <= 7) status = "DUE_SOON";
        else status = "SCHEDULED";
        return new AshaDtos.UpcomingScheduleItem(key, title, dueDate, status, daysDelta, intervalDays);
    }
}
