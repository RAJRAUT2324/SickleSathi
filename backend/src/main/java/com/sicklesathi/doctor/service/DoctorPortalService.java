package com.sicklesathi.doctor.service;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.RiskRuleEngine;
import com.sicklesathi.common.service.RulesLoader;
import com.sicklesathi.doctor.dto.DoctorDtos.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Core service for SickleSathi Doctor portal endpoints wired directly to the shared
 * com.sicklesathi.common repositories, RiskRuleEngine, and RulesLoader.
 */
@Service
public class DoctorPortalService {

    private final PatientRepository patientRepo;
    private final HouseholdRepository householdRepo;
    private final PatientEventRepository eventRepo;
    private final RiskSnapshotRepository riskRepo;
    private final TaskRepository taskRepo;
    private final ReferralRepository referralRepo;
    private final ConsentRepository consentRepo;
    private final RulesConfigRepository rulesRepo;
    private final AuditLogRepository auditLogRepo;
    private final RulesLoader rulesLoader;
    private final RiskRuleEngine riskRuleEngine;
    private final DoctorAggregationService aggregationService;

    public DoctorPortalService(
        PatientRepository patientRepo,
        HouseholdRepository householdRepo,
        PatientEventRepository eventRepo,
        RiskSnapshotRepository riskRepo,
        TaskRepository taskRepo,
        ReferralRepository referralRepo,
        ConsentRepository consentRepo,
        RulesConfigRepository rulesRepo,
        AuditLogRepository auditLogRepo,
        RulesLoader rulesLoader,
        RiskRuleEngine riskRuleEngine,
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
        this.rulesLoader = rulesLoader;
        this.riskRuleEngine = riskRuleEngine;
        this.aggregationService = aggregationService;
    }

    public DoctorOverviewResponse getOverview(String district, String phc, String village) {
        List<Patient> allPatients = patientRepo.findAll();
        List<Patient> filtered = filterPatients(allPatients, district, phc, village);
        Set<String> allowedIds = filtered.stream().map(Patient::getId).collect(Collectors.toSet());

        Map<String, RiskSnapshot> riskMap = latestRiskMap(allowedIds);
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskItem> allTasks = taskRepo.findAll();
        List<Referral> allReferrals = referralRepo.findAll();

        List<DoctorPatientRowDto> rows = filtered.stream()
            .map(p -> toPatientRow(p, riskMap.get(p.getId()), consentMap.getOrDefault(p.getId(), false), allTasks, allReferrals))
            .sorted(Comparator
                .comparingInt((DoctorPatientRowDto r) -> DoctorAnalyticsCalculator.riskRank(r.riskLevel()))
                .thenComparingInt(DoctorPatientRowDto::score)
                .reversed())
            .toList();

        long highRiskCount = rows.stream().filter(r -> "HIGH".equals(r.riskLevel())).count();
        long redFlagCount = rows.stream().filter(r -> "RED_FLAG".equals(r.riskLevel())).count();
        long overdueFollowUps = allTasks.stream()
            .filter(t -> allowedIds.contains(t.getPatientId()))
            .filter(t -> t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED)
            .count();
        long incompleteReferrals = allReferrals.stream()
            .filter(r -> allowedIds.contains(r.getPatientId()))
            .filter(r -> r.getStatus() != Referral.Status.DISCHARGED)
            .count();

        int rulesVersion = DoctorAnalyticsCalculator.parseRulesVersion(rulesLoader.getActiveRules().getVersion());

        return new DoctorOverviewResponse(
            new OverviewSummaryDto(rows.size(), highRiskCount, redFlagCount, overdueFollowUps, incompleteReferrals),
            rows.stream().limit(15).toList(),
            buildFilterOptions(allPatients),
            rulesVersion
        );
    }

    public DoctorAnalyticsResponse getAnalytics(String district, String phc, String village) {
        List<Patient> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Set<String> allowedIds = filtered.stream().map(Patient::getId).collect(Collectors.toSet());
        Instant now = Instant.now();

        List<VillageRiskBucketDto> riskByVillage = aggregationService.aggregateRiskByVillage(filtered);
        ReferralStatsDto referralStats = aggregationService.aggregateReferralStats(allowedIds);
        List<MissedDoseReasonStatDto> missedDoseReasons = aggregationService.aggregateMissedDoseReasons(allowedIds);
        List<WeeklyOverduePointDto> overdueByWeek =
            DoctorAnalyticsCalculator.computeOverdueByWeek(taskRepo.findAll(), allowedIds, now);

        Map<String, RiskSnapshot> riskMap = latestRiskMap(allowedIds);
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskItem> allTasks = taskRepo.findAll();
        List<Referral> allReferrals = referralRepo.findAll();

        List<DoctorPatientRowDto> pregnantPatients = filtered.stream()
            .filter(Patient::isPregnant)
            .map(p -> toPatientRow(p, riskMap.get(p.getId()), consentMap.getOrDefault(p.getId(), false), allTasks, allReferrals))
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
        List<Patient> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Map<String, Patient> patientMap = filtered.stream()
            .collect(Collectors.toMap(Patient::getId, Function.identity(), (a, b) -> a));
        Map<String, RiskSnapshot> riskMap = latestRiskMap(patientMap.keySet());

        return referralRepo.findAll().stream()
            .filter(r -> patientMap.containsKey(r.getPatientId()))
            .filter(r -> status == null || status.isBlank() || (r.getStatus() != null && status.equalsIgnoreCase(r.getStatus().name())))
            .filter(r -> escalated == null || !escalated || r.isEscalated())
            .map(r -> toReferralView(r, patientMap.get(r.getPatientId()), riskMap.get(r.getPatientId())))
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
        List<Patient> filtered = filterPatients(patientRepo.findAll(), district, phc, village);
        Set<String> allowedIds = filtered.stream().map(Patient::getId).collect(Collectors.toSet());
        Map<String, RiskSnapshot> riskMap = latestRiskMap(allowedIds);
        Map<String, Boolean> consentMap = geneticConsentMap();
        List<TaskItem> allTasks = taskRepo.findAll();
        List<Referral> allReferrals = referralRepo.findAll();

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        List<DoctorPatientRowDto> matched = filtered.stream()
            .filter(p -> isPregnant == null || p.isPregnant() == isPregnant)
            .filter(p -> {
                if (q.isEmpty()) return true;
                String phcName = DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict());
                return containsIgnoreCase(p.getName(), q)
                    || containsIgnoreCase(p.getSyntheticId(), q)
                    || containsIgnoreCase(p.getVillage(), q)
                    || containsIgnoreCase(phcName, q);
            })
            .map(p -> toPatientRow(p, riskMap.get(p.getId()), consentMap.getOrDefault(p.getId(), false), allTasks, allReferrals))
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
        Patient p = patientRepo.findById(patientId)
            .or(() -> patientRepo.findBySyntheticId(patientId))
            .orElseThrow(() -> new NoSuchElementException("Patient not found: " + patientId));

        boolean consentGranted = consentRepo.findByPatientIdOrderByGrantedAtDesc(p.getId()).stream()
            .filter(c -> DoctorAnalyticsCalculator.isGeneticConsentPurpose(c.getPurpose()))
            .findFirst()
            .map(Consent::isGranted)
            .orElse(false);

        Instant now = Instant.now();
        LocalDate ninetyDaysAgo = LocalDate.now().minusDays(90);

        List<HandoverEventDto> timeline = eventRepo
            .findByPatientIdAndEventDateGreaterThanEqualOrderByEventDateDesc(p.getId(), ninetyDaysAgo)
            .stream()
            .map(this::toHandoverEvent)
            .toList();

        List<HandoverEventDto> missedEvents = timeline.stream()
            .filter(e -> PatientEvent.TYPE_MISSED_DOSE.equalsIgnoreCase(e.type()))
            .toList();
        long forgot = missedEvents.stream().filter(e -> "forgot".equalsIgnoreCase(e.missedDoseReason())).count();
        long stockout = missedEvents.stream().filter(e -> "stockout".equalsIgnoreCase(e.missedDoseReason())).count();

        RiskSnapshot latestRisk = riskRepo.findTopByPatientIdOrderByComputedAtDesc(p.getId()).orElse(null);
        HandoverRiskSnapshotDto riskDto = toHandoverRisk(p.getId(), latestRisk, now);

        List<HandoverTaskDto> pendingTasks = taskRepo.findByPatientIdOrderByDueDateAsc(p.getId()).stream()
            .filter(t -> t.getStatus() != TaskItem.Status.DONE)
            .map(t -> new HandoverTaskDto(
                t.getId(),
                t.getPatientId(),
                t.getType(),
                DoctorAnalyticsCalculator.toInstantStartOfDay(t.getDueDate()),
                t.getStatus() != null ? t.getStatus().name() : "OPEN",
                t.getAssignedTo()
            ))
            .toList();

        List<ReferralViewDto> refHistory = referralRepo.findByPatientIdOrderByReferredAtDesc(p.getId()).stream()
            .map(r -> toReferralView(r, p, latestRisk))
            .toList();

        Household hh = p.getHouseholdId() != null ? householdRepo.findById(p.getHouseholdId()).orElse(null) : null;
        List<String> memberLabels = hh == null ? List.of(p.getName()) : hh.getMembers().stream()
            .map(m -> m.getName() + " (" + m.getRelation() + ", " + m.getAge() + "y)")
            .toList();
        List<String> unscreenedLabels = hh == null ? List.of() : hh.getUnscreenedMembers().stream()
            .map(m -> m.getName() + " (" + m.getRelation() + ", " + m.getAge() + "y)")
            .toList();

        int screenedCount = Math.max(0, memberLabels.size() - unscreenedLabels.size());

        HandoverPatientDto patientDto = new HandoverPatientDto(
            p.getId(),
            p.getSyntheticId(),
            p.getName(),
            p.getAge(),
            p.getSex(),
            p.getVillage(),
            DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict()),
            p.getDistrict(),
            DoctorAnalyticsCalculator.gateGenotype(p.getGenotype(), consentGranted),
            consentGranted,
            p.isOnHydroxyurea(),
            p.isPregnant(),
            p.getTrimester(),
            DoctorAnalyticsCalculator.toInstantStartOfDay(p.getLastVisitDate()),
            p.getAbhaId(),
            p.getProvisionalId()
        );

        int rulesVersion = DoctorAnalyticsCalculator.parseRulesVersion(rulesLoader.getActiveRules().getVersion());

        return new PatientHandoverResponse(
            patientDto,
            riskDto,
            DoctorAnalyticsCalculator.resolveRedFlagMessage(latestRisk),
            timeline,
            new HandoverMissedDosesDto(missedEvents.size(), forgot, stockout, missedEvents),
            pendingTasks,
            refHistory,
            new HandoverHouseholdDto(
                hh != null ? hh.getId() : (p.getHouseholdId() != null ? p.getHouseholdId() : ""),
                memberLabels.size(),
                screenedCount,
                unscreenedLabels.size(),
                memberLabels,
                unscreenedLabels
            ),
            now,
            rulesVersion
        );
    }

    public RulesResponse getRules() {
        RulesConfig rules = rulesLoader.getActiveRules();
        List<AuditLogViewDto> history = loadRulesAuditHistory();
        return new RulesResponse(toRulesView(rules), history);
    }

    public RulesResponse updateRules(UpdateRulesRequest request, String actorUserId) {
        if (request == null || request.weights() == null || request.weights().isEmpty()) {
            throw new IllegalArgumentException("Rule weights cannot be empty.");
        }
        Instant now = Instant.now();
        RulesConfig current = rulesLoader.getActiveRules();
        RulesConfig next = DoctorAnalyticsCalculator.applyRulesUpdate(current, request, actorUserId, now);
        RulesConfig saved = rulesRepo.save(next);
        auditLogRepo.save(DoctorAnalyticsCalculator.buildRulesAuditLog(saved, actorUserId, request.changeNote(), now));

        // Recompute all patient risk snapshots so ASHA priority list immediately reflects updated weights
        LocalDate today = LocalDate.now();
        for (Patient patient : patientRepo.findAll()) {
            List<PatientEvent> events = eventRepo.findByPatientIdOrderByEventDateDescEnteredAtDesc(patient.getId());
            RiskSnapshot recomputed = riskRuleEngine.evaluate(patient, events, saved, today);
            // Preserve previous ML second opinion without letting it affect score/level
            riskRepo.findTopByPatientIdOrderByComputedAtDesc(patient.getId())
                .map(RiskSnapshot::getMlSecondOpinion)
                .ifPresent(recomputed::setMlSecondOpinion);
            riskRepo.save(recomputed);
        }

        return new RulesResponse(toRulesView(saved), loadRulesAuditHistory());
    }

    private List<AuditLogViewDto> loadRulesAuditHistory() {
        return auditLogRepo.findTop100ByOrderByAtDesc().stream()
            .filter(a -> a.getEntity() != null && a.getEntity().startsWith("rules:"))
            .map(a -> new AuditLogViewDto(a.getId(), a.getUserId(), a.getAction(), a.getEntity(), a.getDetails(), a.getAt()))
            .toList();
    }

    private RulesViewDto toRulesView(RulesConfig r) {
        int ver = DoctorAnalyticsCalculator.parseRulesVersion(r.getVersion());
        RuleThresholdsDto th = r.getThresholds() == null
            ? new RuleThresholdsDto(3, 6, 7)
            : new RuleThresholdsDto(r.getThresholds().getLowMax(), r.getThresholds().getModerateMax(), r.getThresholds().getHighMin());
        List<RuleWeightDto> weights = r.getWeights().stream()
            .map(w -> new RuleWeightDto(w.getId(), w.getLabel(), w.getCategory(), w.getField() + " " + w.getOperator(), w.getPoints()))
            .toList();
        List<RedFlagDto> redFlags = r.getRedFlags().stream()
            .map(rf -> new RedFlagDto(rf.getId(), rf.getLabel(), DoctorAnalyticsCalculator.RED_FLAG_FIXED_MESSAGE))
            .toList();
        return new RulesViewDto(
            r.getId() != null ? r.getId() : "rules-v" + ver,
            ver,
            th,
            weights,
            redFlags,
            r.getUpdatedBy() != null ? r.getUpdatedBy() : "system",
            r.getUpdatedAt() != null ? r.getUpdatedAt() : Instant.now()
        );
    }

    private List<Patient> filterPatients(List<Patient> patients, String district, String phc, String village) {
        return patients.stream()
            .filter(p -> district == null || district.isBlank() || district.equalsIgnoreCase(p.getDistrict()))
            .filter(p -> phc == null || phc.isBlank() || phc.equalsIgnoreCase(DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict())))
            .filter(p -> village == null || village.isBlank() || village.equalsIgnoreCase(p.getVillage()))
            .toList();
    }

    private Map<String, RiskSnapshot> latestRiskMap(Set<String> patientIds) {
        Map<String, RiskSnapshot> map = new HashMap<>();
        for (String pid : patientIds) {
            riskRepo.findTopByPatientIdOrderByComputedAtDesc(pid).ifPresent(r -> map.put(pid, r));
        }
        return map;
    }

    private Map<String, Boolean> geneticConsentMap() {
        Map<String, Boolean> map = new HashMap<>();
        for (Consent c : consentRepo.findAll()) {
            if (DoctorAnalyticsCalculator.isGeneticConsentPurpose(c.getPurpose())) {
                map.put(c.getPatientId(), c.isGranted());
            }
        }
        return map;
    }

    private DoctorPatientRowDto toPatientRow(
        Patient p,
        RiskSnapshot risk,
        boolean consentGranted,
        List<TaskItem> allTasks,
        List<Referral> allReferrals
    ) {
        String level = (risk != null && risk.getLevel() != null) ? risk.getLevel().name() : "LOW";
        int score = risk != null ? risk.getScore() : 0;
        List<String> fired = extractFiredRuleLabels(risk);
        long overdueCount = allTasks.stream()
            .filter(t -> p.getId().equals(t.getPatientId()))
            .filter(t -> t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED)
            .count();
        String activeRef = allReferrals.stream()
            .filter(r -> p.getId().equals(r.getPatientId()) && r.getStatus() != Referral.Status.DISCHARGED)
            .map(r -> r.getStatus().name())
            .findFirst()
            .orElse(null);

        return new DoctorPatientRowDto(
            p.getId(),
            p.getSyntheticId(),
            p.getName(),
            p.getAge(),
            p.getSex(),
            p.getVillage(),
            DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict()),
            p.getDistrict(),
            DoctorAnalyticsCalculator.gateGenotype(p.getGenotype(), consentGranted),
            consentGranted,
            p.isOnHydroxyurea(),
            p.isPregnant(),
            p.getTrimester(),
            DoctorAnalyticsCalculator.toInstantStartOfDay(p.getLastVisitDate()),
            score,
            level,
            fired,
            DoctorAnalyticsCalculator.RED_FLAG_LEVEL.equals(level),
            overdueCount,
            activeRef
        );
    }

    private ReferralViewDto toReferralView(Referral r, Patient p, RiskSnapshot risk) {
        return new ReferralViewDto(
            r.getId(),
            r.getPatientId(),
            p.getName(),
            p.getSyntheticId(),
            p.getVillage(),
            DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict()),
            p.getDistrict(),
            r.getReason(),
            r.getStatus() != null ? r.getStatus().name() : "REFERRED",
            r.getReferredAt(),
            r.getReachedAt(),
            null,
            null,
            r.isEscalated(),
            p.getPhcPhone(),
            (risk != null && risk.getLevel() != null) ? risk.getLevel().name() : "LOW"
        );
    }

    private HandoverEventDto toHandoverEvent(PatientEvent e) {
        return new HandoverEventDto(
            e.getId(),
            e.getPatientId(),
            e.getType(),
            DoctorAnalyticsCalculator.toInstantStartOfDay(e.getEventDate()),
            e.getEnteredAt(),
            e.getSeverity(),
            e.getMissedDoseReason(),
            e.getNotes(),
            e.getRecordedBy(),
            e.isSyncedFromOffline()
        );
    }

    private HandoverRiskSnapshotDto toHandoverRisk(String patientId, RiskSnapshot risk, Instant now) {
        if (risk == null) {
            return new HandoverRiskSnapshotDto("rs-default", patientId, 0, "LOW", List.of(), 1, null, now);
        }
        String mlSummary = risk.getMlSecondOpinion() == null
            ? null
            : Math.round(risk.getMlSecondOpinion().getProbability() * 100) + "% (" + risk.getMlSecondOpinion().getLabel() + ")";
        return new HandoverRiskSnapshotDto(
            risk.getId(),
            risk.getPatientId(),
            risk.getScore(),
            risk.getLevel() != null ? risk.getLevel().name() : "LOW",
            extractFiredRuleLabels(risk),
            DoctorAnalyticsCalculator.parseRulesVersion(risk.getRulesVersion()),
            mlSummary,
            risk.getComputedAt()
        );
    }

    private List<String> extractFiredRuleLabels(RiskSnapshot risk) {
        if (risk == null) return List.of();
        if (risk.getLevel() == RiskSnapshot.Level.RED_FLAG && risk.getRedFlagReasons() != null && !risk.getRedFlagReasons().isEmpty()) {
            return risk.getRedFlagReasons();
        }
        if (risk.getFiredRules() == null) return List.of();
        return risk.getFiredRules().stream().map(RiskSnapshot.FiredRule::getLabel).toList();
    }

    private FilterOptionsDto buildFilterOptions(List<Patient> patients) {
        List<String> districts = patients.stream()
            .map(Patient::getDistrict)
            .filter(Objects::nonNull)
            .distinct()
            .sorted()
            .toList();
        List<PhcOptionDto> phcs = patients.stream()
            .map(p -> new PhcOptionDto(DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict()), p.getDistrict()))
            .distinct()
            .sorted(Comparator.comparing(PhcOptionDto::name))
            .toList();
        List<VillageOptionDto> villages = patients.stream()
            .map(p -> new VillageOptionDto(p.getVillage(), DoctorAnalyticsCalculator.resolvePhcForVillage(p.getVillage(), p.getDistrict()), p.getDistrict()))
            .distinct()
            .sorted(Comparator.comparing(VillageOptionDto::name))
            .toList();
        return new FilterOptionsDto(districts, phcs, villages);
    }

    private boolean containsIgnoreCase(String value, String lowerQuery) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerQuery);
    }
}
