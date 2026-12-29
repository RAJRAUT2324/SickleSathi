package com.sicklesathi.platform;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.asha.service.EventService;
import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.service.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class PlatformV3Controller {

    private final PatientRepository patientRepository;
    private final PatientEventRepository eventRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final TaskRepository taskRepository;
    private final ReferralRepository referralRepository;
    private final ConsentRepository consentRepository;
    private final FacilityRepository facilityRepository;
    private final FacilityInventoryRepository inventoryRepository;
    private final AlertRepository alertRepository;
    private final TeleConsultRepository teleConsultRepository;
    private final IncentiveRateRepository incentiveRateRepository;
    private final AshaIncentiveRepository incentiveRepository;
    private final DeviceSessionRepository deviceSessionRepository;
    private final SyncConflictRepository syncConflictRepository;
    private final HouseholdRepository householdRepository;
    private final EventService eventService;
    private final RulesLoader rulesLoader;
    private final AuditService auditService;
    private final SmsProvider smsProvider;
    private final VoiceExtractService voiceExtractService;
    private final OutbreakDetectionService outbreakService;
    private final String qrSigningSecret;

    public PlatformV3Controller(
            PatientRepository patientRepository,
            PatientEventRepository eventRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            TaskRepository taskRepository,
            ReferralRepository referralRepository,
            ConsentRepository consentRepository,
            FacilityRepository facilityRepository,
            FacilityInventoryRepository inventoryRepository,
            AlertRepository alertRepository,
            TeleConsultRepository teleConsultRepository,
            IncentiveRateRepository incentiveRateRepository,
            AshaIncentiveRepository incentiveRepository,
            DeviceSessionRepository deviceSessionRepository,
            SyncConflictRepository syncConflictRepository,
            HouseholdRepository householdRepository,
            EventService eventService,
            RulesLoader rulesLoader,
            AuditService auditService,
            SmsProvider smsProvider,
            VoiceExtractService voiceExtractService,
            OutbreakDetectionService outbreakService,
            @Value("${sicklesathi.jwt.secret:}") String qrSigningSecret
    ) {
        this.patientRepository = patientRepository;
        this.eventRepository = eventRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.taskRepository = taskRepository;
        this.referralRepository = referralRepository;
        this.consentRepository = consentRepository;
        this.facilityRepository = facilityRepository;
        this.inventoryRepository = inventoryRepository;
        this.alertRepository = alertRepository;
        this.teleConsultRepository = teleConsultRepository;
        this.incentiveRateRepository = incentiveRateRepository;
        this.incentiveRepository = incentiveRepository;
        this.deviceSessionRepository = deviceSessionRepository;
        this.syncConflictRepository = syncConflictRepository;
        this.householdRepository = householdRepository;
        this.eventService = eventService;
        this.rulesLoader = rulesLoader;
        this.auditService = auditService;
        this.smsProvider = smsProvider;
        this.voiceExtractService = voiceExtractService;
        this.outbreakService = outbreakService;
        this.qrSigningSecret = (qrSigningSecret != null && !qrSigningSecret.isBlank())
                ? qrSigningSecret
                : UUID.randomUUID().toString();
    }

    // 1. Daily Mission List (up to rules.missionListSize = 5)
    public record MissionItem(String patientId, String syntheticId, String patientName, String village,
                              String category, String reason, String urgency, String riskLevel) {}

    @GetMapping("/mission-list")
    @PreAuthorize("hasAnyRole('ASHA','DOCTOR','ADMIN')")
    public List<MissionItem> getMissionList(@AuthenticationPrincipal AuthenticatedUser actor) {
        RulesConfig rules = rulesLoader.getActiveRules();
        int limit = Math.max(1, Math.min(rules.getMissionListSize(), 10));
        List<Patient> patients = (actor != null && "ASHA".equals(actor.role()) && actor.village() != null && !actor.village().isBlank())
                ? patientRepository.findByVillageIgnoreCase(actor.village())
                : patientRepository.findAll();

        Map<String, RiskSnapshot> latestSnap = new HashMap<>();
        for (RiskSnapshot s : riskSnapshotRepository.findAll()) {
            RiskSnapshot cur = latestSnap.get(s.getPatientId());
            if (cur == null || (s.getComputedAt() != null && (cur.getComputedAt() == null || s.getComputedAt().isAfter(cur.getComputedAt())))) {
                latestSnap.put(s.getPatientId(), s);
            }
        }
        LocalDate today = LocalDate.now();
        List<MissionItem> candidates = new ArrayList<>();
        for (Patient p : patients) {
            RiskSnapshot rs = latestSnap.get(p.getId());
            RiskSnapshot.Level lvl = rs != null && rs.getLevel() != null ? rs.getLevel() : RiskSnapshot.Level.LOW;
            if (lvl == RiskSnapshot.Level.RED_FLAG) {
                candidates.add(new MissionItem(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), "RED_FLAG",
                        rs.getSummaryReason() != null ? rs.getSummaryReason() : "Urgent warning sign", "URGENT", lvl.name()));
            } else if ("SAM".equalsIgnoreCase(p.getMalnutritionStatus()) || "MAM".equalsIgnoreCase(p.getMalnutritionStatus())) {
                candidates.add(new MissionItem(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), "MALNUTRITION",
                        "MUAC " + (p.getMuacCm() != null ? p.getMuacCm() + " cm " : "") + "(" + p.getMalnutritionStatus() + ") follow-up due",
                        "SAM".equalsIgnoreCase(p.getMalnutritionStatus()) ? "HIGH" : "NORMAL", lvl.name()));
            } else if (p.isPregnant()) {
                candidates.add(new MissionItem(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), "ANC_VISIT",
                        "Pregnant (T" + (p.getTrimester() != null ? p.getTrimester() : 1) + ") ANC BP & hydration check", "HIGH", lvl.name()));
            } else if (p.getLastVisitDate() == null || ChronoUnit.DAYS.between(p.getLastVisitDate(), today) > rules.getOverdueVisitDays()) {
                long gap = p.getLastVisitDate() == null ? 90 : ChronoUnit.DAYS.between(p.getLastVisitDate(), today);
                candidates.add(new MissionItem(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), "DUE_TASK",
                        "Overdue home visit (" + gap + " days since last check)", "NORMAL", lvl.name()));
            } else if (p.getVaccinations() != null && p.getVaccinations().stream().anyMatch(v -> "OVERDUE".equalsIgnoreCase(v.getStatus()) || "DUE".equalsIgnoreCase(v.getStatus()))) {
                candidates.add(new MissionItem(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), "VACCINE_DUE",
                        "Immunization reminder due", "NORMAL", lvl.name()));
            }
        }
        Map<String, Integer> rank = Map.of("URGENT", 0, "HIGH", 1, "NORMAL", 2);
        candidates.sort(Comparator.comparingInt((MissionItem m) -> rank.getOrDefault(m.urgency(), 3))
                .thenComparing(MissionItem::patientName, String.CASE_INSENSITIVE_ORDER));
        return candidates.stream().limit(limit).toList();
    }

    // 2. Voice structured extractor (deterministic keyword dictionary mr/hi/en)
    public record VoiceExtractRequest(String transcript, String lang) {}

    @PostMapping("/voice/extract")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public VoiceExtractService.ExtractedVoiceFields extractVoice(@RequestBody VoiceExtractRequest req) {
        return voiceExtractService.extract(req.transcript(), req.lang());
    }

    // 3. Duplicate prevention (Devanagari transliteration + Levenshtein + village + age ±1)
    public record DuplicateCheckRequest(String name, String village, Integer age) {}
    public record DuplicateMatch(String id, String syntheticId, String name, String village, int age, double similarity) {}

    @PostMapping("/patients/check-duplicate")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','ADMIN')")
    public List<DuplicateMatch> checkDuplicate(@RequestBody DuplicateCheckRequest req) {
        if (req.name() == null || req.name().isBlank()) return List.of();
        String normQuery = NameNormalizer.normalize(req.name());
        String keyQuery = NameNormalizer.phoneticKey(req.name());
        List<Patient> pool = (req.village() != null && !req.village().isBlank())
                ? patientRepository.findByVillageIgnoreCase(req.village().trim())
                : patientRepository.findAll();

        List<DuplicateMatch> matches = new ArrayList<>();
        for (Patient p : pool) {
            int ageDiff = req.age() != null ? Math.abs(p.getAge() - req.age()) : 0;
            if (ageDiff > 1) continue;
            double sim = NameNormalizer.similarity(normQuery, p.getName());
            boolean phoneticHit = !keyQuery.isEmpty() && keyQuery.equals(NameNormalizer.phoneticKey(p.getName()));
            if (sim >= 0.65 || phoneticHit) {
                matches.add(new DuplicateMatch(p.getId(), p.getSyntheticId(), p.getName(), p.getVillage(), p.getAge(),
                        Math.round(Math.max(sim, phoneticHit ? 0.78 : sim) * 100.0) / 100.0));
            }
        }
        matches.sort(Comparator.comparingDouble(DuplicateMatch::similarity).reversed());
        return matches.stream().limit(5).toList();
    }

    // 4. Aarogya Pass QR payload (consent-gated genotype)
    public record AarogyaPassResponse(String patientRef, String signature, String bloodGroup, List<String> allergies,
                                      boolean isPregnant, Integer trimester, String genotype, boolean genotypeIncluded,
                                      String generatedAt, String disclaimer) {}

    @GetMapping("/patients/{id}/pass")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public AarogyaPassResponse getAarogyaPass(@PathVariable String id) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        boolean consent = hasGeneticConsent(p.getId());
        String ref = p.getSyntheticId() != null ? p.getSyntheticId() : p.getId();
        String sig = hmacShort(ref + "|" + (p.getBloodGroup() == null ? "" : p.getBloodGroup()));
        return new AarogyaPassResponse(
                ref, sig, p.getBloodGroup(), p.getAllergies() != null ? p.getAllergies() : List.of(),
                p.isPregnant(), p.getTrimester(), consent ? p.getGenotype() : null, consent,
                Instant.now().toString(),
                "Synthetic demo pass. Encrypt locally with family PIN before sharing."
        );
    }

    // 5. Alerts queue & SMS fallback creation
    public record CreateAlertRequest(String patientId, String eventId, String severity, int ruleScore,
                                     String pathway, List<String> reasons, String channel, String facilityCode, List<String> flagCodes) {}

    @GetMapping("/alerts")
    @PreAuthorize("hasAnyRole('PHC_NURSE','DOCTOR','ADMIN')")
    public List<AlertRecord> listAlerts(@RequestParam(required = false) String status) {
        List<AlertRecord> all = alertRepository.findAllByOrderByCreatedAtDesc();
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            all = all.stream().filter(a -> a.getStatus().name().equalsIgnoreCase(status.trim())).toList();
        }
        return all.stream()
                .sorted(Comparator.comparingInt((AlertRecord a) -> a.getSeverity() == AlertRecord.Severity.RED ? 0 : 1)
                        .thenComparing(Comparator.comparingInt(AlertRecord::getRuleScore).reversed()))
                .toList();
    }

    @PostMapping("/alerts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public AlertRecord createAlert(@RequestBody CreateAlertRequest req, @AuthenticationPrincipal AuthenticatedUser actor) {
        Patient p = patientRepository.findById(req.patientId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        RulesConfig rules = rulesLoader.getActiveRules();
        AlertRecord a = new AlertRecord();
        a.setPatientId(p.getId());
        a.setEventId(req.eventId());
        a.setSeverity("RED".equalsIgnoreCase(req.severity()) ? AlertRecord.Severity.RED : AlertRecord.Severity.AMBER);
        a.setRuleScore(req.ruleScore());
        a.setPathway(req.pathway() != null ? req.pathway() : "sickle_cell");
        a.setReasons(req.reasons() != null ? req.reasons() : List.of());
        a.setChannel("SMS_FALLBACK".equalsIgnoreCase(req.channel()) ? AlertRecord.Channel.SMS_FALLBACK : AlertRecord.Channel.SYNC);
        String sms = SmsPayloadBuilder.build(rules.getSmsFormatVersion(), p.getSyntheticId(), req.facilityCode(),
                a.getSeverity().name(), req.flagCodes() != null ? req.flagCodes() : List.of("RF"), Instant.now());
        a.setSmsPayload(sms);
        a.setCreatedAt(Instant.now());
        AlertRecord saved = alertRepository.save(a);
        if (a.getChannel() == AlertRecord.Channel.SMS_FALLBACK) {
            smsProvider.send(p.getPhcPhone() != null ? p.getPhcPhone() : "108", sms);
        }
        auditService.log(actor != null ? actor.userId() : "system", "CREATE_ALERT", "alerts", saved.getId(), "severity=" + saved.getSeverity());
        return saved;
    }

    @PatchMapping("/alerts/{id}/acknowledge")
    @PreAuthorize("hasAnyRole('PHC_NURSE','DOCTOR','ADMIN')")
    public AlertRecord acknowledgeAlert(@PathVariable String id, @RequestBody(required = false) Map<String, String> body,
                                        @AuthenticationPrincipal AuthenticatedUser actor) {
        AlertRecord a = alertRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALERT_NOT_FOUND", "Alert not found"));
        String nextStatus = body != null ? body.getOrDefault("status", "ACKNOWLEDGED") : "ACKNOWLEDGED";
        a.setStatus("RESOLVED".equalsIgnoreCase(nextStatus) ? AlertRecord.Status.RESOLVED : AlertRecord.Status.ACKNOWLEDGED);
        a.setAcknowledgedAt(Instant.now());
        a.setAcknowledgedBy(actor != null ? actor.username() : "nurse");
        AlertRecord saved = alertRepository.save(a);
        auditService.log(actor != null ? actor.userId() : "system", "ACK_ALERT", "alerts", saved.getId(), "status=" + saved.getStatus());
        return saved;
    }

    // 6. Facilities & Inventory + 2dsphere smart routing
    public record InventoryView(String id, String facilityId, String facilityName, String facilityCode,
                                String district, String phone, String itemName, int quantity,
                                int reorderThreshold, String unit, boolean lowStock, Instant updatedAt) {}
    public record RoutedFacility(String facilityId, String code, String name, String type, String district,
                                 String phone, double lat, double lng, double distanceKm, int quantity, String unit, String coordsNote) {}

    @GetMapping("/inventory")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public List<InventoryView> getInventory(@RequestParam(required = false) String facilityId,
                                            @RequestParam(required = false) String district) {
        Map<String, Facility> facMap = facilityRepository.findAll().stream()
                .collect(Collectors.toMap(Facility::getId, f -> f, (x, y) -> x));
        return inventoryRepository.findAll().stream()
                .filter(inv -> facilityId == null || facilityId.isBlank() || inv.getFacilityId().equals(facilityId))
                .map(inv -> {
                    Facility f = facMap.get(inv.getFacilityId());
                    if (f == null) return null;
                    if (district != null && !district.isBlank() && !f.getDistrict().equalsIgnoreCase(district)) return null;
                    return new InventoryView(inv.getId(), f.getId(), f.getName(), f.getCode(), f.getDistrict(),
                            f.getPhone(), inv.getItemName(), inv.getQuantity(), inv.getReorderThreshold(),
                            inv.getUnit(), inv.getQuantity() <= inv.getReorderThreshold(), inv.getUpdatedAt());
                })
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(InventoryView::lowStock).reversed()
                        .thenComparing(InventoryView::facilityName))
                .toList();
    }

    @PatchMapping("/inventory/{id}")
    @PreAuthorize("hasAnyRole('PHC_NURSE','DOCTOR','ADMIN')")
    public FacilityInventory updateInventory(@PathVariable String id, @RequestBody Map<String, Integer> body,
                                             @AuthenticationPrincipal AuthenticatedUser actor) {
        FacilityInventory inv = inventoryRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVENTORY_NOT_FOUND", "Inventory item not found"));
        Integer qty = body.get("quantity");
        if (qty == null || qty < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_QTY", "quantity must be >= 0");
        }
        inv.setQuantity(qty);
        inv.setUpdatedAt(Instant.now());
        inv.setUpdatedBy(actor != null ? actor.username() : "nurse");
        FacilityInventory saved = inventoryRepository.save(inv);
        auditService.log(actor != null ? actor.userId() : "system", "UPDATE_INVENTORY", "facility_inventory", saved.getId(),
                saved.getItemName() + "=" + qty);
        return saved;
    }

    @GetMapping("/inventory/route")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public List<RoutedFacility> routeStockedFacilities(
            @RequestParam String item,
            @RequestParam(defaultValue = "20.7453") double lat,
            @RequestParam(defaultValue = "78.6022") double lng
    ) {
        Map<String, Facility> facMap = facilityRepository.findAll().stream()
                .collect(Collectors.toMap(Facility::getId, f -> f, (x, y) -> x));
        return inventoryRepository.findByItemNameIgnoreCaseAndQuantityGreaterThan(item.trim(), 0).stream()
                .map(inv -> {
                    Facility f = facMap.get(inv.getFacilityId());
                    if (f == null || f.getLocation() == null) return null;
                    double fLat = f.getLocation().getY();
                    double fLng = f.getLocation().getX();
                    double dist = OutbreakDetectionService.haversineKm(lat, lng, fLat, fLng);
                    return new RoutedFacility(f.getId(), f.getCode(), f.getName(), f.getType().name(),
                            f.getDistrict(), f.getPhone(), fLat, fLng, Math.round(dist * 10.0) / 10.0,
                            inv.getQuantity(), inv.getUnit(), f.getCoordsNote());
                })
                .filter(Objects::nonNull)
                .sorted(Comparator.comparingDouble(RoutedFacility::distanceKm))
                .toList();
    }

    // 7. Pre-consult 5-second card + Tele-consult queue
    public record PreConsultCard(String patientId, String syntheticId, String name, int age, String sex,
                                 String village, String district, String bloodGroup, String genotype, boolean genotypeConsent,
                                 String malnutritionStatus, Double muacCm, boolean isPregnant, Integer trimester,
                                 List<String> allergies, List<String> activeMedications,
                                 RiskSnapshot latestRisk, List<Map<String, Object>> vitalsTrend,
                                 String lastAshaNote, List<TaskItem> openTasks, String disclaimer) {}

    @GetMapping("/patients/{id}/preconsult")
    @PreAuthorize("hasAnyRole('DOCTOR','PHC_NURSE','ADMIN')")
    public PreConsultCard getPreConsult(@PathVariable String id) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        boolean consent = hasGeneticConsent(p.getId());
        RiskSnapshot rs = riskSnapshotRepository.findTopByPatientIdOrderByComputedAtDesc(id).orElse(null);
        List<PatientEvent> events = eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id);
        List<TaskItem> openTasks = taskRepository.findByPatientIdOrderByDueDateAsc(id).stream()
                .filter(t -> t.getStatus() != TaskItem.Status.DONE).toList();
        List<Map<String, Object>> trend = events.stream()
                .filter(e -> e.getDetails() != null && (e.getDetails().containsKey("bpSystolic") || e.getDetails().containsKey("tempC") || e.getDetails().containsKey("spo2")))
                .limit(10)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>(e.getDetails());
                    m.put("date", e.getEventDate() != null ? e.getEventDate().toString() : "");
                    return m;
                }).toList();
        String lastNote = events.stream().map(PatientEvent::getNotes).filter(n -> n != null && !n.isBlank()).findFirst().orElse("");
        return new PreConsultCard(p.getId(), p.getSyntheticId(), p.getName(), p.getAge(), p.getSex(), p.getVillage(),
                p.getDistrict(), p.getBloodGroup(), consent ? p.getGenotype() : null, consent,
                p.getMalnutritionStatus(), p.getMuacCm(), p.isPregnant(), p.getTrimester(),
                p.getAllergies() != null ? p.getAllergies() : List.of(),
                p.getActiveMedications() != null ? p.getActiveMedications() : List.of(),
                rs, trend, lastNote, openTasks,
                "Decision-support only. Genotype masked without GENETIC_RESULTS consent.");
    }

    @GetMapping("/tele-consults")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public List<TeleConsult> listTeleConsults(@RequestParam(required = false) String status) {
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            return teleConsultRepository.findByStatusOrderByCreatedAtDesc(TeleConsult.Status.valueOf(status.trim().toUpperCase(Locale.ROOT)));
        }
        return teleConsultRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/tele-consults")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public TeleConsult createTeleConsult(@RequestBody TeleConsult req, @AuthenticationPrincipal AuthenticatedUser actor) {
        if (req.getPatientId() == null || req.getPatientId().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "patientId is required");
        }
        // Reject oversized inline media (>1MB base64 approximation)
        if (req.getMediaRefs() != null) {
            for (String m : req.getMediaRefs()) {
                if (m != null && m.length() > 1_400_000) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "MEDIA_TOO_LARGE", "Each image must be <= 1 MB");
                }
            }
        }
        req.setId(null);
        req.setSubmittedBy(actor != null ? actor.username() : "asha1");
        req.setStatus(TeleConsult.Status.WAITING);
        req.setCreatedAt(Instant.now());
        TeleConsult saved = teleConsultRepository.save(req);
        auditService.log(actor != null ? actor.userId() : "system", "CREATE_TELE_CONSULT", "tele_consults", saved.getId(), "patient=" + saved.getPatientId());
        return saved;
    }

    @PatchMapping("/tele-consults/{id}/review")
    @PreAuthorize("hasAnyRole('DOCTOR')")
    public TeleConsult reviewTeleConsult(@PathVariable String id, @RequestBody Map<String, String> body,
                                         @AuthenticationPrincipal AuthenticatedUser actor) {
        TeleConsult tc = teleConsultRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONSULT_NOT_FOUND", "Tele-consult not found"));
        tc.setDoctorId(actor != null ? actor.username() : "doctor1");
        tc.setDoctorAdvice(body.getOrDefault("doctorAdvice", ""));
        tc.setDoctorNotes(body.getOrDefault("doctorNotes", ""));
        String status = body.getOrDefault("status", "REVIEWED");
        tc.setStatus("REFERRED".equalsIgnoreCase(status) ? TeleConsult.Status.REFERRED : TeleConsult.Status.REVIEWED);
        tc.setReviewedAt(Instant.now());
        TeleConsult saved = teleConsultRepository.save(tc);
        auditService.log(actor != null ? actor.userId() : "system", "REVIEW_TELE_CONSULT", "tele_consults", saved.getId(), "status=" + saved.getStatus());
        return saved;
    }

    // 8. Outbreak Surveillance Heatmap
    @GetMapping("/outbreaks/heatmap")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN','PHC_NURSE')")
    public List<OutbreakDetectionService.ClusterSignal> getOutbreakHeatmap() {
        Map<String, Patient> pMap = patientRepository.findAll().stream()
                .collect(Collectors.toMap(Patient::getId, p -> p, (a, b) -> a));
        return outbreakService.detectClusters(eventRepository.findAll(), pMap, rulesLoader.getActiveRules());
    }

    // 9. ASHA Incentives (clearly labeled illustrative rates)
    @GetMapping("/incentives/rates")
    @PreAuthorize("hasAnyRole('ASHA','DOCTOR','ADMIN')")
    public List<IncentiveRate> getIncentiveRates() {
        return incentiveRateRepository.findAll();
    }

    @GetMapping("/incentives")
    @PreAuthorize("hasAnyRole('ASHA','ADMIN','DOCTOR')")
    public List<AshaIncentive> listIncentives(@AuthenticationPrincipal AuthenticatedUser actor) {
        if (actor != null && "ASHA".equals(actor.role())) {
            return incentiveRepository.findByAshaIdOrderByCreatedAtDesc(actor.username());
        }
        return incentiveRepository.findAllByOrderByCreatedAtDesc();
    }

    @PatchMapping("/incentives/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public AshaIncentive approveIncentive(@PathVariable String id, @AuthenticationPrincipal AuthenticatedUser actor) {
        AshaIncentive inc = incentiveRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INCENTIVE_NOT_FOUND", "Incentive not found"));
        inc.setStatus(AshaIncentive.Status.APPROVED);
        inc.setApprovedAt(Instant.now());
        inc.setApprovedBy(actor != null ? actor.username() : "admin1");
        AshaIncentive saved = incentiveRepository.save(inc);
        auditService.log(actor != null ? actor.userId() : "system", "APPROVE_INCENTIVE", "asha_incentives", saved.getId(), "amount=" + saved.getAmountInr());
        return saved;
    }

    // 10. Generic HMIS-style CSV Exports (illustrative)
    @GetMapping(value = "/exports/csv", produces = "text/csv")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public ResponseEntity<String> exportCsv(@RequestParam(defaultValue = "patients") String type) {
        StringBuilder sb = new StringBuilder();
        sb.append("# Illustrative HMIS-style CSV export (synthetic demo data - not an official government template)\n");
        switch (type.toLowerCase(Locale.ROOT)) {
            case "referrals" -> {
                sb.append("id,patientId,village,status,escalated,referredAt,reason\n");
                for (Referral r : referralRepository.findAll()) {
                    sb.append(csv(r.getId())).append(',').append(csv(r.getPatientId())).append(',').append(csv(r.getVillage()))
                            .append(',').append(csv(r.getStatus())).append(',').append(r.isEscalated())
                            .append(',').append(csv(r.getReferredAt())).append(',').append(csv(r.getReason())).append('\n');
                }
            }
            case "alerts" -> {
                sb.append("id,patientId,severity,pathway,status,channel,ruleScore,createdAt\n");
                for (AlertRecord a : alertRepository.findAll()) {
                    sb.append(csv(a.getId())).append(',').append(csv(a.getPatientId())).append(',').append(csv(a.getSeverity()))
                            .append(',').append(csv(a.getPathway())).append(',').append(csv(a.getStatus()))
                            .append(',').append(csv(a.getChannel())).append(',').append(a.getRuleScore())
                            .append(',').append(csv(a.getCreatedAt())).append('\n');
                }
            }
            case "inventory" -> {
                sb.append("facilityId,itemName,quantity,reorderThreshold,unit\n");
                for (FacilityInventory i : inventoryRepository.findAll()) {
                    sb.append(csv(i.getFacilityId())).append(',').append(csv(i.getItemName())).append(',').append(i.getQuantity())
                            .append(',').append(i.getReorderThreshold()).append(',').append(csv(i.getUnit())).append('\n');
                }
            }
            default -> {
                sb.append("syntheticId,district,village,age,sex,bloodGroup,isPregnant,malnutritionStatus,muacCm\n");
                for (Patient p : patientRepository.findAll()) {
                    sb.append(csv(p.getSyntheticId())).append(',').append(csv(p.getDistrict())).append(',').append(csv(p.getVillage()))
                            .append(',').append(p.getAge()).append(',').append(csv(p.getSex())).append(',').append(csv(p.getBloodGroup()))
                            .append(',').append(p.isPregnant()).append(',').append(csv(p.getMalnutritionStatus()))
                            .append(',').append(csv(p.getMuacCm())).append('\n');
                }
            }
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"sicklesathi-" + type + "-illustrative.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(sb.toString());
    }

    // 11. Offline Sync Push/Pull & Conflict Protection (clinically critical fields never silently overwritten)
    public record PatientPatchMutation(String patientId, long baseSyncVersion, Instant clientUpdatedAt, Map<String, Object> fields) {}
    public record SyncPushRequest(List<AshaDtos.CreateEventRequest> events, List<PatientPatchMutation> patientUpdates) {}
    public record SyncPushResponse(int syncedEvents, int duplicateEvents, int updatedPatients, List<SyncConflict> conflicts) {}

    @PostMapping("/sync/push")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','ADMIN')")
    public SyncPushResponse syncPush(@RequestBody SyncPushRequest req, @AuthenticationPrincipal AuthenticatedUser actor) {
        int synced = 0, dup = 0, updated = 0;
        List<SyncConflict> conflicts = new ArrayList<>();
        String userId = actor != null ? actor.userId() : "system";
        String username = actor != null ? actor.username() : "asha1";

        if (req.events() != null) {
            for (AshaDtos.CreateEventRequest ev : req.events()) {
                EventService.EventProcessResult res = eventService.recordEvent(ev, userId, username);
                if (res.duplicate()) dup++; else synced++;
            }
        }
        Set<String> criticalFields = Set.of("genotype", "isPregnant", "consent");
        if (req.patientUpdates() != null) {
            for (PatientPatchMutation mut : req.patientUpdates()) {
                Patient p = patientRepository.findById(mut.patientId()).orElse(null);
                if (p == null || mut.fields() == null) continue;
                boolean versionMismatch = mut.baseSyncVersion() < p.getSyncVersion();
                boolean changed = false;
                for (Map.Entry<String, Object> entry : mut.fields().entrySet()) {
                    String f = entry.getKey();
                    Object val = entry.getValue();
                    if (versionMismatch && criticalFields.contains(f)) {
                        Object serverVal = "genotype".equals(f) ? p.getGenotype() : ("isPregnant".equals(f) ? p.isPregnant() : null);
                        if (!Objects.equals(serverVal, val)) {
                            SyncConflict c = new SyncConflict();
                            c.setEntity("patients");
                            c.setEntityId(p.getId());
                            c.setField(f);
                            c.setServerValue(serverVal);
                            c.setClientValue(val);
                            c.setResolution(SyncConflict.Resolution.PENDING_REVIEW);
                            c.setCreatedAt(Instant.now());
                            conflicts.add(syncConflictRepository.save(c));
                            continue;
                        }
                    }
                    switch (f) {
                        case "migrationDestination" -> { p.setMigrationDestination(String.valueOf(val)); changed = true; }
                        case "isMigrated" -> { p.setMigrated(Boolean.TRUE.equals(val)); changed = true; }
                        case "muacCm" -> {
                            double m = Double.parseDouble(String.valueOf(val));
                            p.setMuacCm(m);
                            p.setMalnutritionStatus(RiskRuleEngine.classifyMuac(m, rulesLoader.getActiveRules()));
                            changed = true;
                        }
                        case "isPregnant" -> { p.setPregnant(Boolean.TRUE.equals(val)); changed = true; }
                        case "genotype" -> { p.setGenotype(String.valueOf(val)); changed = true; }
                        default -> {}
                    }
                }
                if (changed) {
                    p.setSyncVersion(p.getSyncVersion() + 1);
                    p.setClientUpdatedAt(mut.clientUpdatedAt() != null ? mut.clientUpdatedAt() : Instant.now());
                    patientRepository.save(p);
                    updated++;
                }
            }
        }
        auditService.log(userId, "SYNC_PUSH", "sync", "batch", "events=" + synced + ", conflicts=" + conflicts.size());
        return new SyncPushResponse(synced, dup, updated, conflicts);
    }

    @GetMapping("/sync/pull")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','ADMIN')")
    public Map<String, Object> syncPull(@RequestParam(required = false) String since) {
        return Map.of(
                "serverTime", Instant.now().toString(),
                "patients", patientRepository.findAll().stream().limit(200).toList(),
                "openConflicts", syncConflictRepository.findByResolutionOrderByCreatedAtDesc(SyncConflict.Resolution.PENDING_REVIEW)
        );
    }

    @GetMapping("/sync/conflicts")
    @PreAuthorize("hasAnyRole('PHC_NURSE','DOCTOR','ADMIN')")
    public List<SyncConflict> listConflicts() {
        return syncConflictRepository.findAllByOrderByCreatedAtDesc();
    }

    @PatchMapping("/sync/conflicts/{id}/resolve")
    @PreAuthorize("hasAnyRole('PHC_NURSE','DOCTOR','ADMIN')")
    public SyncConflict resolveConflict(@PathVariable String id, @RequestBody Map<String, String> body,
                                        @AuthenticationPrincipal AuthenticatedUser actor) {
        SyncConflict c = syncConflictRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONFLICT_NOT_FOUND", "Sync conflict not found"));
        String keep = body.getOrDefault("keep", "server");
        if ("client".equalsIgnoreCase(keep)) {
            patientRepository.findById(c.getEntityId()).ifPresent(p -> {
                if ("isPregnant".equals(c.getField())) p.setPregnant(Boolean.TRUE.equals(c.getClientValue()));
                if ("genotype".equals(c.getField())) p.setGenotype(String.valueOf(c.getClientValue()));
                p.setSyncVersion(p.getSyncVersion() + 1);
                patientRepository.save(p);
            });
        }
        c.setResolution(SyncConflict.Resolution.RESOLVED);
        c.setResolvedAt(Instant.now());
        c.setResolvedBy(actor != null ? actor.username() : "nurse");
        return syncConflictRepository.save(c);
    }

    // 12. Device Management / Revoke
    @GetMapping("/auth/devices")
    @PreAuthorize("hasRole('ADMIN')")
    public List<DeviceSession> listDevices() {
        return deviceSessionRepository.findAllByOrderByLastSeenDesc();
    }

    @PostMapping("/auth/revoke-device")
    @PreAuthorize("hasRole('ADMIN')")
    public DeviceSession revokeDevice(@RequestBody Map<String, String> body, @AuthenticationPrincipal AuthenticatedUser actor) {
        String userId = body.getOrDefault("userId", "").trim();
        String deviceId = body.getOrDefault("deviceId", "").trim();
        if (deviceId.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "deviceId is required");
        }
        DeviceSession ds = deviceSessionRepository.findByUserIdAndDeviceId(userId, deviceId)
                .orElseGet(() -> {
                    DeviceSession n = new DeviceSession();
                    n.setUserId(userId);
                    n.setUsername(userId);
                    n.setDeviceId(deviceId);
                    return n;
                });
        ds.setRevoked(true);
        ds.setRevokedAt(Instant.now());
        ds.setRevokedBy(actor != null ? actor.username() : "admin1");
        ds.setLastSeen(Instant.now());
        DeviceSession saved = deviceSessionRepository.save(ds);
        auditService.log(actor != null ? actor.userId() : "system", "REVOKE_DEVICE", "device_sessions", saved.getId(), "device=" + deviceId);
        return saved;
    }

    // helpers
    private boolean hasGeneticConsent(String patientId) {
        return consentRepository.findTopByPatientIdAndPurposeOrderByGrantedAtDesc(patientId, "GENETIC_RESULTS")
                .map(Consent::isGranted).orElse(false);
    }

    private String hmacShort(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(qrSigningSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 8; i++) sb.append(String.format("%02x", raw[i]));
            return sb.toString();
        } catch (Exception ex) {
            return "demo-sig";
        }
    }

    private String csv(Object v) {
        if (v == null) return "";
        String s = String.valueOf(v).replace("\"", "\"\"");
        return (s.contains(",") || s.contains("\"") || s.contains("\n")) ? "\"" + s + "\"" : s;
    }
}
