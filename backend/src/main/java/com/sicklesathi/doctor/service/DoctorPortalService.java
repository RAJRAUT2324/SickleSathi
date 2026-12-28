package com.sicklesathi.doctor.service;

import com.sicklesathi.doctor.dto.DoctorDtos.*;
import com.sicklesathi.doctor.stub.CommonModelStubs.*;
import com.sicklesathi.doctor.stub.CommonRepositoryStubs.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Core service for SickleSathi Doctor portal endpoints.
 * Enforces genetic consent gating, red-flag overrides, and audit logging on rules updates.
 *
 * TODO: Wire to com.sicklesathi.common repositories once merged into main.
 */
@Service
public class DoctorPortalService {

    private final PatientReadRepo patientRepo;
    private final HouseholdReadRepo householdRepo;
    private final EventReadRepo eventRepo;
    private final RiskSnapshotReadRepo riskRepo;
    private final TaskReadRepo taskRepo;
    private final ReferralReadRepo referralRepo;
    private final ConsentReadRepo consentRepo;
    private final RulesStoreRepo rulesRepo;
    private final AuditLogStoreRepo auditLogRepo;
    private final DoctorAggregationService aggregationService;

    public DoctorPortalService(
        PatientReadRepo patientRepo,
        HouseholdReadRepo householdRepo,
        EventReadRepo eventRepo,
        RiskSnapshotReadRepo riskRepo,
        TaskReadRepo taskRepo,
        ReferralReadRepo referralRepo,
        ConsentReadRepo consentRepo,
        RulesStoreRepo rulesRepo,
        AuditLogStoreRepo auditLogRepo,
        DoctorAggregationService aggregationService
    ) {
        this.patientRepo = patientRepo;
        this.householdRepo = householdRepo;
        this.eventRepo = eventRepo;
        this.riskRepo = riskRepo;
        this.taskRepo = taskRepo;
        this.referralRepo = referralRepo;
        this.consentRepo = consentRepo;
        this.rulesRepo = rulesRepo;
        this.auditLogRepo = auditLogRepo;
        this.aggregationService = aggregationService;
    }

    public DoctorOverviewResponse getOverview(String district, String phc, String village) {
        List<PatientDoc> allPatients = patientRepo.findAll();
        List<PatientDoc> filtered = filterPatients(allPatients, district, phc, village);
        Set<String> allowedIds = filtered.stream().map(PatientDoc::id).collect(Collectors.toSet());

        Map<String, RiskSnapshotDoc> riskMap = latestRiskMap();
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskDoc> allTasks = taskRepo.findAll();
        List<ReferralDoc> allReferrals = referralRepo.findAll();

        List<DoctorPatientRowDto> rows = filtered.stream()
            .map(p -> toPatientRow(p, riskMap.get(p.id()), consentMap.getOrDefault(p.id(), false), allTasks, allReferrals))
            .sorted(Comparator
                .comparingInt((DoctorPatientRowDto r) -> DoctorAnalyticsCalculator.riskRank(r.riskLevel()))
                .thenComparingInt(DoctorPatientRowDto::score)
                .reversed())
            .toList();

        long highRiskCount = rows.stream().filter(r -> "HIGH".equals(r.riskLevel())).count();
        long redFlagCount = rows.stream().filter(r -> "RED_FLAG".equals(r.riskLevel())).count();
        long overdueFollowUps = allTasks.stream()
            .filter(t -> allowedIds.contains(t.patientId()))
            .filter(t -> "OPEN".equals(t.status()) || "ESCALATED".equals(t.status()))
            .count();
        long incompleteReferrals = allReferrals.stream()
            .filter(r -> allowedIds.contains(r.patientId()))
            .filter(r -> !"DISCHARGED".equals(r.status()))
            .count();

        int rulesVersion = rulesRepo.findLatest().map(RulesDoc::version).orElse(0);

        return new DoctorOverviewResponse(
            new OverviewSummaryDto(rows.size(), highRiskCount, redFlagCount, overdueFollowUps, incompleteReferrals),
            rows.stream().limit(15).toList(),
            buildFilterOptions(allPatients),
            rulesVersion
        );
    }

    public DoctorAnalyticsResponse getAnalytics(String district, String phc, String village) {
        List<PatientDoc> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Set<String> allowedIds = filtered.stream().map(PatientDoc::id).collect(Collectors.toSet());
        Instant now = Instant.now();

        List<VillageRiskBucketDto> riskByVillage = aggregationService.aggregateRiskByVillage(allowedIds);
        ReferralStatsDto referralStats = aggregationService.aggregateReferralStats(allowedIds);
        List<MissedDoseReasonStatDto> missedDoseReasons = aggregationService.aggregateMissedDoseReasons(allowedIds);
        List<WeeklyOverduePointDto> overdueByWeek =
            DoctorAnalyticsCalculator.computeOverdueByWeek(taskRepo.findAll(), allowedIds, now);

        Map<String, RiskSnapshotDoc> riskMap = latestRiskMap();
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskDoc> allTasks = taskRepo.findAll();
        List<ReferralDoc> allReferrals = referralRepo.findAll();

        List<DoctorPatientRowDto> pregnantPatients = filtered.stream()
            .filter(PatientDoc::isPregnant)
            .map(p -> toPatientRow(p, riskMap.get(p.id()), consentMap.getOrDefault(p.id(), false), allTasks, allReferrals))
            .sorted(Comparator.comparingInt((DoctorPatientRowDto r) -> DoctorAnalyticsCalculator.riskRank(r.riskLevel())).reversed())
            .toList();

        return new DoctorAnalyticsResponse(
            riskByVillage,
            overdueByWeek,
            referralStats,
            missedDoseReasons,
            pregnantPatients
        );
    }

    public List<ReferralViewDto> getReferrals(
        String status,
        Boolean escalated,
        String district,
        String phc,
        String village
    ) {
        List<PatientDoc> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Map<String, PatientDoc> patientMap = filtered.stream()
            .collect(Collectors.toMap(PatientDoc::id, Function.identity()));
        Map<String, RiskSnapshotDoc> riskMap = latestRiskMap();

        return referralRepo.findAll().stream()
            .filter(r -> patientMap.containsKey(r.patientId()))
            .filter(r -> status == null || status.isBlank() || status.equalsIgnoreCase(r.status()))
            .filter(r -> escalated == null || !escalated || r.escalated())
            .map(r -> {
                PatientDoc p = patientMap.get(r.patientId());
                RiskSnapshotDoc risk = riskMap.get(r.patientId());
                return new ReferralViewDto(
                    r.id(),
                    r.patientId(),
                    p.name(),
                    p.syntheticId(),
                    p.village(),
                    p.phc(),
                    p.district(),
                    r.reason(),
                    r.status(),
                    r.referredAt(),
                    r.reachedAt(),
                    r.admittedAt(),
                    r.dischargedAt(),
                    r.escalated(),
                    null, // TODO: populate PHC contact phone from PHC directory collection when added to common
                    risk != null ? risk.level() : "LOW"
                );
            })
            .sorted(Comparator
                .comparing(ReferralViewDto::escalated).reversed()
                .thenComparing(ReferralViewDto::referredAt, Comparator.nullsLast(Comparator.reverseOrder())))
            .toList();
    }

    public PagedResponseDto<DoctorPatientRowDto> getPatients(
        String search,
        String district,
        String phc,
        String village,
        String riskLevel,
        Boolean isPregnant,
        int page,
        int size
    ) {
        List<PatientDoc> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Map<String, RiskSnapshotDoc> riskMap = latestRiskMap();
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskDoc> allTasks = taskRepo.findAll();
        List<ReferralDoc> allReferrals = referralRepo.findAll();

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        List<DoctorPatientRowDto> matched = filtered.stream()
            .filter(p -> isPregnant == null || p.isPregnant() == isPregnant)
            .filter(p -> q.isEmpty()
                || p.name().toLowerCase(Locale.ROOT).contains(q)
                || p.syntheticId().toLowerCase(Locale.ROOT).contains(q)
                || p.village().toLowerCase(Locale.ROOT).contains(q)
                || p.phc().toLowerCase(Locale.ROOT).contains(q))
            .map(p -> toPatientRow(p, riskMap.get(p.id()), consentMap.getOrDefault(p.id(), false), allTasks, allReferrals))
            .filter(r -> riskLevel == null || riskLevel.isBlank() || riskLevel.equalsIgnoreCase(r.riskLevel()))
            .sorted(Comparator
                .comparingInt((DoctorPatientRowDto r) -> DoctorAnalyticsCalculator.riskRank(r.riskLevel()))
                .thenComparingInt(DoctorPatientRowDto::score)
                .reversed())
            .toList();

        int safePage = Math.max(1, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        int from = Math.min((safePage - 1) * safeSize, matched.size());
        int to = Math.min(from + safeSize, matched.size());
        int totalPages = Math.max(1, (int) Math.ceil((double) matched.size() / safeSize));

        return new PagedResponseDto<>(matched.subList(from, to), safePage, safeSize, matched.size(), totalPages);
    }

    public PatientHandoverResponse getPatientHandover(String patientId) {
        PatientDoc p = patientRepo.findByIdOrSyntheticId(patientId)
            .orElseThrow(() -> new NoSuchElementException("Patient not found: " + patientId));

        boolean consentGranted = consentRepo
            .findByPatientIdAndPurpose(p.id(), DoctorAnalyticsCalculator.CONSENT_PURPOSE_GENETIC)
            .map(ConsentDoc::granted)
            .orElse(false);

        Instant now = Instant.now();
        Instant ninetyDaysAgo = now.minus(90, ChronoUnit.DAYS);

        List<EventDoc> timeline = eventRepo.findByPatientIdSince(p.id(), ninetyDaysAgo).stream()
            .sorted(Comparator.comparing(EventDoc::eventDate).reversed())
            .toList();

        List<EventDoc> missedEvents = timeline.stream()
            .filter(e -> "missed_dose".equals(e.type()))
            .toList();
        long forgot = missedEvents.stream().filter(e -> "forgot".equalsIgnoreCase(e.missedDoseReason())).count();
        long stockout = missedEvents.stream().filter(e -> "stockout".equalsIgnoreCase(e.missedDoseReason())).count();

        RiskSnapshotDoc risk = riskRepo.findLatestByPatientId(p.id())
            .orElse(new RiskSnapshotDoc("rs-default", p.id(), 0, "LOW", List.of(), 0, null, now));

        List<TaskDoc> pendingTasks = taskRepo.findByPatientIdAndStatusNot(p.id(), "DONE");
        List<ReferralViewDto> refHistory = referralRepo.findByPatientId(p.id()).stream()
            .map(r -> new ReferralViewDto(
                r.id(), r.patientId(), p.name(), p.syntheticId(), p.village(), p.phc(), p.district(),
                r.reason(), r.status(), r.referredAt(), r.reachedAt(), r.admittedAt(), r.dischargedAt(),
                r.escalated(), null, risk.level()))
            .sorted(Comparator.comparing(ReferralViewDto::referredAt, Comparator.nullsLast(Comparator.reverseOrder())))
            .toList();

        HouseholdDoc hh = householdRepo.findById(p.householdId())
            .orElse(new HouseholdDoc(p.householdId(), p.village(), List.of(p.name()), List.of()));

        int screened = hh.members() != null ? hh.members().size() : 0;
        int unscreened = hh.unscreenedMembers() != null ? hh.unscreenedMembers().size() : 0;

        HandoverPatientDto patientDto = new HandoverPatientDto(
            p.id(),
            p.syntheticId(),
            p.name(),
            p.age(),
            p.sex(),
            p.village(),
            p.phc(),
            p.district(),
            // Non-negotiable genetic consent gate
            DoctorAnalyticsCalculator.gateGenotype(p.genotype(), consentGranted),
            consentGranted,
            p.onHydroxyurea(),
            p.isPregnant(),
            p.trimester(),
            p.lastVisitDate(),
            p.abhaId(),
            p.provisionalId()
        );

        int rulesVersion = rulesRepo.findLatest().map(RulesDoc::version).orElse(risk.rulesVersion());

        return new PatientHandoverResponse(
            patientDto,
            risk,
            DoctorAnalyticsCalculator.resolveRedFlagMessage(risk),
            timeline,
            new HandoverMissedDosesDto(missedEvents.size(), forgot, stockout, missedEvents),
            pendingTasks,
            refHistory,
            new HandoverHouseholdDto(hh.id(), screened + unscreened, screened, unscreened, hh.members(), hh.unscreenedMembers()),
            now,
            rulesVersion
        );
    }

    public RulesResponse getRules() {
        RulesDoc rules = rulesRepo.findLatest()
            .orElseThrow(() -> new NoSuchElementException("No rules configuration found."));
        List<AuditLogDoc> history = auditLogRepo.findByEntityPrefixOrderByAtDesc("rules:");
        return new RulesResponse(rules, history);
    }

    public RulesResponse updateRules(UpdateRulesRequest request, String actorUserId) {
        if (request == null || request.weights() == null || request.weights().isEmpty()) {
            throw new IllegalArgumentException("Rule weights cannot be empty.");
        }
        Instant now = Instant.now();
        RulesDoc current = rulesRepo.findLatest().orElse(null);
        RulesDoc next = DoctorAnalyticsCalculator.buildNextRulesVersion(current, request, actorUserId, now);
        RulesDoc saved = rulesRepo.save(next);
        auditLogRepo.save(DoctorAnalyticsCalculator.buildRulesAuditLog(saved, actorUserId, request.changeNote(), now));
        return new RulesResponse(saved, auditLogRepo.findByEntityPrefixOrderByAtDesc("rules:"));
    }

    private List<PatientDoc> filterPatients(List<PatientDoc> patients, String district, String phc, String village) {
        return patients.stream()
            .filter(p -> district == null || district.isBlank() || district.equals(p.district()))
            .filter(p -> phc == null || phc.isBlank() || phc.equals(p.phc()))
            .filter(p -> village == null || village.isBlank() || village.equals(p.village()))
            .toList();
    }

    private Map<String, RiskSnapshotDoc> latestRiskMap() {
        return riskRepo.findLatestForAllPatients().stream()
            .collect(Collectors.toMap(RiskSnapshotDoc::patientId, Function.identity(), (a, b) -> a));
    }

    private Map<String, Boolean> geneticConsentMap() {
        return consentRepo.findAll().stream()
            .filter(c -> DoctorAnalyticsCalculator.CONSENT_PURPOSE_GENETIC.equals(c.purpose()))
            .collect(Collectors.toMap(ConsentDoc::patientId, ConsentDoc::granted, (a, b) -> b));
    }

    private DoctorPatientRowDto toPatientRow(
        PatientDoc p,
        RiskSnapshotDoc risk,
        boolean consentGranted,
        List<TaskDoc> allTasks,
        List<ReferralDoc> allReferrals
    ) {
        String level = risk != null ? risk.level() : "LOW";
        int score = risk != null ? risk.score() : 0;
        List<String> fired = risk != null && risk.firedRules() != null ? risk.firedRules() : List.of();
        long overdueCount = allTasks.stream()
            .filter(t -> p.id().equals(t.patientId()))
            .filter(t -> "OPEN".equals(t.status()) || "ESCALATED".equals(t.status()))
            .count();
        String activeRef = allReferrals.stream()
            .filter(r -> p.id().equals(r.patientId()) && !"DISCHARGED".equals(r.status()))
            .map(ReferralDoc::status)
            .findFirst()
            .orElse(null);

        return new DoctorPatientRowDto(
            p.id(),
            p.syntheticId(),
            p.name(),
            p.age(),
            p.sex(),
            p.village(),
            p.phc(),
            p.district(),
            DoctorAnalyticsCalculator.gateGenotype(p.genotype(), consentGranted),
            consentGranted,
            p.onHydroxyurea(),
            p.isPregnant(),
            p.trimester(),
            p.lastVisitDate(),
            score,
            level,
            fired,
            DoctorAnalyticsCalculator.RED_FLAG_LEVEL.equals(level),
            overdueCount,
            activeRef
        );
    }

    private FilterOptionsDto buildFilterOptions(List<PatientDoc> patients) {
        List<String> districts = patients.stream().map(PatientDoc::district).distinct().sorted().toList();
        List<PhcOptionDto> phcs = patients.stream()
            .map(p -> new PhcOptionDto(p.phc(), p.district()))
            .distinct()
            .sorted(Comparator.comparing(PhcOptionDto::name))
            .toList();
        List<VillageOptionDto> villages = patients.stream()
            .map(p -> new VillageOptionDto(p.village(), p.phc(), p.district()))
            .distinct()
            .sorted(Comparator.comparing(VillageOptionDto::name))
            .toList();
        return new FilterOptionsDto(districts, phcs, villages);
    }
}
