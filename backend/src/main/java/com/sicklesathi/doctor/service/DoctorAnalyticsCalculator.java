package com.sicklesathi.doctor.service;

import com.sicklesathi.common.model.*;
import com.sicklesathi.doctor.dto.DoctorDtos.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Pure calculation utilities for Doctor portal analytics, consent gating,
 * red-flag override safety checks, and rules versioning against the real
 * com.sicklesathi.common.model entities.
 */
public final class DoctorAnalyticsCalculator {

    public static final String RED_FLAG_LEVEL = "RED_FLAG";
    public static final String RED_FLAG_FIXED_MESSAGE = "Refer Immediately";
    public static final String CONSENT_PURPOSE_GENETIC = "GENETIC_RESULTS";
    public static final String CONSENT_PURPOSE_GENETIC_LEGACY = "care_continuity_genetic_display";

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

    public static String resolvePhcForVillage(String village, String district) {
        if (village == null) return "District PHC";
        return switch (village.trim().toLowerCase(Locale.ROOT)) {
            case "wardha" -> "Seloo PHC";
            case "nagpur (rural)" -> "Kamptee PHC";
            case "gadchiroli" -> "Dhanora PHC";
            case "chandrapur" -> "PHC Mul";
            default -> (district != null && !district.isBlank() ? district : village) + " PHC";
        };
    }

    public static int parseRulesVersion(String rawVersion) {
        if (rawVersion == null || rawVersion.isBlank()) return 1;
        String trimmed = rawVersion.trim();
        try {
            return Integer.parseInt(trimmed);
        } catch (NumberFormatException ignored) {
            String firstPart = trimmed.split("\\.")[0].replaceAll("[^0-9]", "");
            if (!firstPart.isEmpty()) {
                return Integer.parseInt(firstPart);
            }
            return 1;
        }
    }

    public static boolean isGeneticConsentPurpose(String purpose) {
        return CONSENT_PURPOSE_GENETIC.equalsIgnoreCase(purpose)
            || CONSENT_PURPOSE_GENETIC_LEGACY.equalsIgnoreCase(purpose);
    }

    public static String gateGenotype(String genotype, boolean consentGranted) {
        return consentGranted ? genotype : null;
    }

    public static String resolveRedFlagMessage(RiskSnapshot snapshot) {
        if (snapshot != null && snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
            return RED_FLAG_FIXED_MESSAGE;
        }
        return null;
    }

    public static Instant toInstantStartOfDay(LocalDate date) {
        return date == null ? null : date.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    public static List<VillageRiskBucketDto> computeRiskByVillage(
        List<Patient> patients,
        Map<String, RiskSnapshot> latestRiskByPatient
    ) {
        Map<String, long[]> countsByVillage = new TreeMap<>();
        Map<String, Patient> sampleByVillage = new HashMap<>();

        for (Patient p : patients) {
            String village = p.getVillage() != null ? p.getVillage() : "Unknown";
            String district = p.getDistrict() != null ? p.getDistrict() : "Unknown";
            String phc = resolvePhcForVillage(village, district);
            String key = village + "|" + phc + "|" + district;
            countsByVillage.computeIfAbsent(key, k -> new long[4]);
            sampleByVillage.putIfAbsent(key, p);

            RiskSnapshot risk = latestRiskByPatient.get(p.getId());
            String level = (risk != null && risk.getLevel() != null) ? risk.getLevel().name() : "LOW";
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
            Patient sample = sampleByVillage.get(entry.getKey());
            String village = sample.getVillage() != null ? sample.getVillage() : "Unknown";
            String district = sample.getDistrict() != null ? sample.getDistrict() : "Unknown";
            String phc = resolvePhcForVillage(village, district);
            long[] b = entry.getValue();
            result.add(new VillageRiskBucketDto(village, phc, district, b[0], b[1], b[2], b[3]));
        }
        return result;
    }

    public static List<WeeklyOverduePointDto> computeOverdueByWeek(
        List<TaskItem> tasks,
        Set<String> allowedPatientIds,
        Instant referenceTime
    ) {
        List<WeeklyOverduePointDto> points = new ArrayList<>();
        for (int i = 11; i >= 0; i--) {
            Instant start = referenceTime.minus((i + 1L) * 7L, ChronoUnit.DAYS);
            Instant end = referenceTime.minus((long) i * 7L, ChronoUnit.DAYS);

            long openCount = 0;
            long escalatedCount = 0;
            for (TaskItem task : tasks) {
                if (!allowedPatientIds.contains(task.getPatientId())) continue;
                if (task.getStatus() == TaskItem.Status.DONE) continue;
                Instant due = toInstantStartOfDay(task.getDueDate());
                if (due != null && !due.isBefore(start) && !due.isAfter(end)) {
                    if (task.getStatus() == TaskItem.Status.ESCALATED) {
                        escalatedCount++;
                    } else if (task.getStatus() == TaskItem.Status.OPEN) {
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
        List<Referral> referrals,
        Set<String> allowedPatientIds
    ) {
        long referred = 0, reached = 0, admitted = 0, discharged = 0, escalated = 0, total = 0;
        for (Referral ref : referrals) {
            if (!allowedPatientIds.contains(ref.getPatientId())) continue;
            total++;
            if (ref.isEscalated()) escalated++;
            if (ref.getStatus() != null) {
                switch (ref.getStatus()) {
                    case REFERRED -> referred++;
                    case REACHED -> reached++;
                    case ADMITTED -> admitted++;
                    case DISCHARGED -> discharged++;
                }
            }
        }
        int completionRate = total > 0 ? (int) Math.round((discharged * 100.0) / total) : 0;
        return new ReferralStatsDto(total, referred, reached, admitted, discharged, escalated, completionRate);
    }

    public static List<MissedDoseReasonStatDto> computeMissedDoseReasons(
        List<PatientEvent> events,
        Set<String> allowedPatientIds
    ) {
        long forgot = 0, stockout = 0;
        for (PatientEvent ev : events) {
            if (!allowedPatientIds.contains(ev.getPatientId())) continue;
            if (!PatientEvent.TYPE_MISSED_DOSE.equalsIgnoreCase(ev.getType())) continue;
            if ("forgot".equalsIgnoreCase(ev.getMissedDoseReason())) forgot++;
            else if ("stockout".equalsIgnoreCase(ev.getMissedDoseReason())) stockout++;
        }
        long total = forgot + stockout;
        return List.of(
            new MissedDoseReasonStatDto("forgot", forgot, total > 0 ? (int) Math.round((forgot * 100.0) / total) : 0),
            new MissedDoseReasonStatDto("stockout", stockout, total > 0 ? (int) Math.round((stockout * 100.0) / total) : 0)
        );
    }

    /**
     * Merges doctor weight/threshold/red-flag edits into the shared RulesConfig document
     * while preserving rule evaluation metadata (field, operator, value, min, max) so the
     * ASHA RiskRuleEngine immediately evaluates the updated points.
     */
    public static RulesConfig applyRulesUpdate(
        RulesConfig current,
        UpdateRulesRequest request,
        String actorUserId,
        Instant now
    ) {
        int nextVersionNum = parseRulesVersion(current.getVersion()) + 1;
        RulesConfig next = new RulesConfig();
        next.setId(null); // insert new versioned snapshot so history stays auditable
        next.setVersion(String.valueOf(nextVersionNum));
        next.setDisclaimer(current.getDisclaimer());
        next.setRedFlagMessage(RED_FLAG_FIXED_MESSAGE);
        next.setReferralEscalationHours(current.getReferralEscalationHours());
        next.setLookbackDays(current.getLookbackDays());
        next.setCbcDueDays(current.getCbcDueDays());
        next.setOverdueVisitDays(current.getOverdueVisitDays());
        next.setSeverelyOverdueVisitDays(current.getSeverelyOverdueVisitDays());
        next.setExtremeTempLowC(current.getExtremeTempLowC());
        next.setExtremeTempHighC(current.getExtremeTempHighC());

        RulesConfig.Thresholds th = new RulesConfig.Thresholds();
        if (request.thresholds() != null) {
            th.setLowMax(request.thresholds().lowMax());
            th.setModerateMax(request.thresholds().moderateMax());
            th.setHighMin(request.thresholds().highMin());
        } else if (current.getThresholds() != null) {
            th.setLowMax(current.getThresholds().getLowMax());
            th.setModerateMax(current.getThresholds().getModerateMax());
            th.setHighMin(current.getThresholds().getHighMin());
        }
        next.setThresholds(th);

        Map<String, RuleWeightDto> incomingWeights = new HashMap<>();
        if (request.weights() != null) {
            for (RuleWeightDto w : request.weights()) {
                if (w.key() != null) incomingWeights.put(w.key(), w);
            }
        }
        List<RulesConfig.WeightRule> updatedWeights = new ArrayList<>();
        for (RulesConfig.WeightRule existing : current.getWeights()) {
            RulesConfig.WeightRule copy = new RulesConfig.WeightRule();
            copy.setId(existing.getId());
            copy.setField(existing.getField());
            copy.setOperator(existing.getOperator());
            copy.setValue(existing.getValue());
            copy.setMin(existing.getMin());
            copy.setMax(existing.getMax());
            copy.setCategory(existing.getCategory());
            RuleWeightDto edit = incomingWeights.get(existing.getId());
            if (edit != null) {
                copy.setLabel(edit.label() != null && !edit.label().isBlank() ? edit.label() : existing.getLabel());
                copy.setPoints(edit.points());
                if (edit.category() != null && !edit.category().isBlank()) copy.setCategory(edit.category());
            } else {
                copy.setLabel(existing.getLabel());
                copy.setPoints(existing.getPoints());
            }
            updatedWeights.add(copy);
        }
        next.setWeights(updatedWeights);

        Map<String, RedFlagDto> incomingRedFlags = new HashMap<>();
        if (request.redFlags() != null) {
            for (RedFlagDto rf : request.redFlags()) {
                if (rf.key() != null) incomingRedFlags.put(rf.key(), rf);
            }
        }
        List<RulesConfig.RedFlagRule> updatedRedFlags = new ArrayList<>();
        for (RulesConfig.RedFlagRule existing : current.getRedFlags()) {
            RulesConfig.RedFlagRule copy = new RulesConfig.RedFlagRule();
            copy.setId(existing.getId());
            RedFlagDto edit = incomingRedFlags.get(existing.getId());
            copy.setLabel(edit != null && edit.label() != null && !edit.label().isBlank() ? edit.label() : existing.getLabel());
            // Always force fixed safety message
            copy.setMessage(RED_FLAG_FIXED_MESSAGE);
            copy.setEnabled(existing.isEnabled());
            updatedRedFlags.add(copy);
        }
        next.setRedFlags(updatedRedFlags);

        next.setUpdatedBy(actorUserId);
        next.setUpdatedAt(now);
        return next;
    }

    public static AuditLog buildRulesAuditLog(RulesConfig updatedRules, String actorUserId, String changeNote, Instant now) {
        String summary = (changeNote != null && !changeNote.isBlank())
            ? changeNote.trim()
            : "Updated scoring weights to version " + updatedRules.getVersion() + ".";
        AuditLog log = new AuditLog(actorUserId, "UPDATE_RULES", "rules:v" + updatedRules.getVersion(), updatedRules.getId(), summary);
        log.setAt(now);
        return log;
    }
}
