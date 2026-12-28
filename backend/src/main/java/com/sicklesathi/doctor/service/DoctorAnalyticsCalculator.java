package com.sicklesathi.doctor.service;

import com.sicklesathi.doctor.dto.DoctorDtos.*;
import com.sicklesathi.doctor.stub.CommonModelStubs.*;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Pure calculation utilities for Doctor portal analytics, consent gating,
 * red-flag override safety checks, and rules versioning.
 * Kept free of database dependencies so JUnit tests execute deterministically.
 */
public final class DoctorAnalyticsCalculator {

    public static final String RED_FLAG_LEVEL = "RED_FLAG";
    public static final String RED_FLAG_FIXED_MESSAGE = "Refer Immediately";
    public static final String CONSENT_PURPOSE_GENETIC = "care_continuity_genetic_display";

    private static final DateTimeFormatter WEEK_LABEL_FMT =
        DateTimeFormatter.ofPattern("MMM dd").withZone(ZoneOffset.UTC);

    private DoctorAnalyticsCalculator() {}

    public static int riskRank(String level) {
        if (level == null) return 0;
        return switch (level) {
            case "RED_FLAG" -> 4;
            case "HIGH" -> 3;
            case "MODERATE" -> 2;
            case "LOW" -> 1;
            default -> 0;
        };
    }

    /**
     * Enforces non-negotiable genetic consent gate: returns genotype only when consent is granted.
     */
    public static String gateGenotype(String genotype, boolean consentGranted) {
        return consentGranted ? genotype : null;
    }

    /**
     * Red flags always override numerical scoring and ML opinions.
     */
    public static String resolveRedFlagMessage(RiskSnapshotDoc snapshot) {
        if (snapshot != null && RED_FLAG_LEVEL.equals(snapshot.level())) {
            return RED_FLAG_FIXED_MESSAGE;
        }
        return null;
    }

    public static List<VillageRiskBucketDto> computeRiskByVillage(
        List<PatientDoc> patients,
        Map<String, RiskSnapshotDoc> latestRiskByPatient
    ) {
        Map<String, long[]> countsByVillage = new TreeMap<>();
        Map<String, PatientDoc> sampleByVillage = new HashMap<>();

        for (PatientDoc p : patients) {
            String key = p.village() + "|" + p.phc() + "|" + p.district();
            countsByVillage.computeIfAbsent(key, k -> new long[4]);
            sampleByVillage.putIfAbsent(key, p);

            RiskSnapshotDoc risk = latestRiskByPatient.get(p.id());
            String level = risk != null ? risk.level() : "LOW";
            long[] bucket = countsByVillage.get(key);
            switch (level) {
                case "MODERATE" -> bucket[1]++;
                case "HIGH" -> bucket[2]++;
                case "RED_FLAG" -> bucket[3]++;
                default -> bucket[0]++;
            }
        }

        List<VillageRiskBucketDto> result = new ArrayList<>();
        for (Map.Entry<String, long[]> entry : countsByVillage.entrySet()) {
            PatientDoc sample = sampleByVillage.get(entry.getKey());
            long[] b = entry.getValue();
            result.add(new VillageRiskBucketDto(
                sample.village(),
                sample.phc(),
                sample.district(),
                b[0],
                b[1],
                b[2],
                b[3]
            ));
        }
        return result;
    }

    public static List<WeeklyOverduePointDto> computeOverdueByWeek(
        List<TaskDoc> tasks,
        Set<String> allowedPatientIds,
        Instant referenceTime
    ) {
        List<WeeklyOverduePointDto> points = new ArrayList<>();
        for (int i = 11; i >= 0; i--) {
            Instant start = referenceTime.minus((i + 1L) * 7L, ChronoUnit.DAYS);
            Instant end = referenceTime.minus((long) i * 7L, ChronoUnit.DAYS);

            long openCount = 0;
            long escalatedCount = 0;
            for (TaskDoc task : tasks) {
                if (!allowedPatientIds.contains(task.patientId())) continue;
                if ("DONE".equals(task.status())) continue;
                Instant due = task.dueDate();
                if (due != null && !due.isBefore(start) && !due.isAfter(end)) {
                    if ("ESCALATED".equals(task.status())) {
                        escalatedCount++;
                    } else if ("OPEN".equals(task.status())) {
                        openCount++;
                    }
                }
            }
            points.add(new WeeklyOverduePointDto(
                "W-" + (12 - i),
                WEEK_LABEL_FMT.format(start),
                openCount + escalatedCount,
                escalatedCount
            ));
        }
        return points;
    }

    public static ReferralStatsDto computeReferralStats(
        List<ReferralDoc> referrals,
        Set<String> allowedPatientIds
    ) {
        long referred = 0;
        long reached = 0;
        long admitted = 0;
        long discharged = 0;
        long escalated = 0;
        long total = 0;

        for (ReferralDoc ref : referrals) {
            if (!allowedPatientIds.contains(ref.patientId())) continue;
            total++;
            if (ref.escalated()) escalated++;
            switch (ref.status()) {
                case "REFERRED" -> referred++;
                case "REACHED" -> reached++;
                case "ADMITTED" -> admitted++;
                case "DISCHARGED" -> discharged++;
                default -> { }
            }
        }

        int completionRate = total > 0 ? (int) Math.round((discharged * 100.0) / total) : 0;
        return new ReferralStatsDto(total, referred, reached, admitted, discharged, escalated, completionRate);
    }

    public static List<MissedDoseReasonStatDto> computeMissedDoseReasons(
        List<EventDoc> events,
        Set<String> allowedPatientIds
    ) {
        long forgot = 0;
        long stockout = 0;
        for (EventDoc ev : events) {
            if (!allowedPatientIds.contains(ev.patientId())) continue;
            if (!"missed_dose".equals(ev.type())) continue;
            if ("forgot".equalsIgnoreCase(ev.missedDoseReason())) {
                forgot++;
            } else if ("stockout".equalsIgnoreCase(ev.missedDoseReason())) {
                stockout++;
            }
        }
        long total = forgot + stockout;
        int forgotPct = total > 0 ? (int) Math.round((forgot * 100.0) / total) : 0;
        int stockoutPct = total > 0 ? (int) Math.round((stockout * 100.0) / total) : 0;

        return List.of(
            new MissedDoseReasonStatDto("forgot", forgot, forgotPct),
            new MissedDoseReasonStatDto("stockout", stockout, stockoutPct)
        );
    }

    /**
     * Builds next versioned RulesDoc forcing fixed "Refer Immediately" message on every red flag.
     */
    public static RulesDoc buildNextRulesVersion(
        RulesDoc current,
        UpdateRulesRequest request,
        String actorUserId,
        Instant now
    ) {
        int nextVersion = (current != null ? current.version() : 0) + 1;
        RuleThresholdsDoc thresholds = request.thresholds() != null
            ? request.thresholds()
            : (current != null ? current.thresholds() : new RuleThresholdsDoc(3, 6, 7));

        List<RedFlagDoc> normalizedRedFlags = request.redFlags() == null
            ? List.of()
            : request.redFlags().stream()
                .map(rf -> new RedFlagDoc(rf.key(), rf.label(), RED_FLAG_FIXED_MESSAGE))
                .toList();

        return new RulesDoc(
            "rules-v" + nextVersion,
            nextVersion,
            thresholds,
            request.weights() == null ? List.of() : List.copyOf(request.weights()),
            normalizedRedFlags,
            actorUserId,
            now
        );
    }

    public static AuditLogDoc buildRulesAuditLog(
        RulesDoc updatedRules,
        String actorUserId,
        String changeNote,
        Instant now
    ) {
        String summary = (changeNote != null && !changeNote.isBlank())
            ? changeNote.trim()
            : "Updated scoring weights to version " + updatedRules.version() + ".";
        return new AuditLogDoc(
            "aud-" + now.toEpochMilli(),
            actorUserId,
            "UPDATE_RULES",
            "rules:v" + updatedRules.version(),
            summary,
            now
        );
    }
}
