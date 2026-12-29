package com.sicklesathi.common.service;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RiskSnapshot;
import com.sicklesathi.common.model.RulesConfig;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RiskRuleEngine {

    public static final String RF_CHEST_PAIN_BREATHLESSNESS = "chest_pain_or_breathlessness";
    public static final String RF_SEVERE_ABDOMINAL_DISTENSION = "severe_abdominal_pain_distension";
    public static final String RF_PAIN_SEVERE_PALLOR = "pain_with_severe_pallor";
    public static final String RF_JOINT_SWELLING_REDNESS = "joint_swelling_or_redness";
    public static final String RF_SEVERE_HEADACHE_LIMB_WEAKNESS = "severe_headache_or_limb_weakness";
    public static final String RF_STROKE_SIGNS = "stroke_signs";
    public static final String RF_ANY_FEVER_OR_INFECTION = "any_fever_or_infection";
    public static final String RF_SEVERE_ILLNESS_UNDER_2 = "severe_illness_child_under_2";
    // Phase 3 multi-pathway red flag codes
    public static final String RF_PREGNANCY_HIGH_BP = "pregnancy_high_bp";
    public static final String RF_PREGNANCY_HEADACHE_VISION = "pregnancy_danger_headache_vision";
    public static final String RF_PREGNANCY_CONVULSIONS = "pregnancy_convulsions";
    public static final String RF_PREGNANCY_HEAVY_BLEEDING = "pregnancy_heavy_bleeding";
    public static final String RF_PREGNANCY_REDUCED_FETAL = "pregnancy_reduced_fetal_movement";
    public static final String RF_SAM_DANGER_SIGNS = "sam_with_danger_signs";
    public static final String RF_SNAKEBITE = "snakebite";
    public static final String RF_SEVERE_DEHYDRATION = "severe_dehydration";

    public static String classifyMuac(double muacCm, RulesConfig rules) {
        RulesConfig.MuacThresholds mt = rules != null && rules.getMuacThresholds() != null
                ? rules.getMuacThresholds()
                : new RulesConfig.MuacThresholds();
        if (muacCm < mt.getSamMaxCm()) return "SAM";
        if (muacCm < mt.getMamMaxCm()) return "MAM";
        return "NORMAL";
    }

    public record ExtractedFeatures(
            int feverDays,
            int painScore,
            boolean lowFluid,
            boolean recentInfection,
            int missedDoses14d,
            long daysSinceVisit,
            int priorCrises12m,
            boolean extremeTemperature,
            boolean pallorOrYellowEyes,
            boolean breathlessness,
            double maxTempC,
            List<String> triggeredRedFlags
    ) {}

    public ExtractedFeatures extractFeatures(Patient patient, List<PatientEvent> allEvents, RulesConfig rules, LocalDate asOfDate) {
        LocalDate cutoff = asOfDate.minusDays(rules.getLookbackDays());

        List<PatientEvent> recentEvents = allEvents.stream()
                .filter(e -> e.getEventDate() != null && !e.getEventDate().isBefore(cutoff) && !e.getEventDate().isAfter(asOfDate))
                .toList();

        int feverDays = 0;
        int maxPain = 0;
        boolean lowFluid = false;
        boolean recentInfection = false;
        int missedDoses = 0;
        boolean extremeTemp = false;
        boolean pallorOrYellow = false;
        boolean severePallor = false;
        boolean breathlessness = false;
        double maxTempC = 36.8;
        boolean severeIllnessPresent = false;
        Set<String> redFlagCodes = new LinkedHashSet<>();

        for (PatientEvent e : recentEvents) {
            String type = e.getType() == null ? "" : e.getType().toLowerCase(Locale.ROOT);
            int sev = e.getSeverity() == null ? 0 : e.getSeverity();

            if (e.getRedFlagCodes() != null) {
                for (String code : e.getRedFlagCodes()) {
                    if (code != null && !code.isBlank()) {
                        redFlagCodes.add(code.trim().toLowerCase(Locale.ROOT));
                    }
                }
            }

            switch (type) {
                case PatientEvent.TYPE_FEVER -> {
                    int days = e.getFeverDays() != null && e.getFeverDays() > 0 ? e.getFeverDays() : 1;
                    feverDays = Math.max(feverDays, days);
                    if (e.getMaxTempC() != null) {
                        maxTempC = Math.max(maxTempC, e.getMaxTempC());
                        if (e.getMaxTempC() >= rules.getExtremeTempHighC() || e.getMaxTempC() <= rules.getExtremeTempLowC()) {
                            extremeTemp = true;
                        }
                    }
                    if (sev >= 7) severeIllnessPresent = true;
                }
                case PatientEvent.TYPE_PAIN -> {
                    maxPain = Math.max(maxPain, sev);
                    if (sev >= 7) severeIllnessPresent = true;
                }
                case PatientEvent.TYPE_LOW_FLUID -> lowFluid = true;
                case PatientEvent.TYPE_INFECTION -> {
                    recentInfection = true;
                    if (sev >= 7) severeIllnessPresent = true;
                }
                case PatientEvent.TYPE_MISSED_DOSE -> missedDoses++;
                case PatientEvent.TYPE_BREATHLESSNESS -> {
                    breathlessness = true;
                    redFlagCodes.add(RF_CHEST_PAIN_BREATHLESSNESS);
                    severeIllnessPresent = true;
                }
                case PatientEvent.TYPE_PALLOR -> {
                    pallorOrYellow = true;
                    if (e.isSeverePallor() || sev >= 7) {
                        severePallor = true;
                    }
                }
                default -> {}
            }

            if (e.isYellowEyes()) {
                pallorOrYellow = true;
            }
            if (e.isSeverePallor()) {
                pallorOrYellow = true;
                severePallor = true;
            }
            if (e.getMaxTempC() != null) {
                maxTempC = Math.max(maxTempC, e.getMaxTempC());
                if (e.getMaxTempC() >= rules.getExtremeTempHighC() || e.getMaxTempC() <= rules.getExtremeTempLowC()) {
                    extremeTemp = true;
                }
            }
        }

        // Compute last visit date from either visit events or patient.lastVisitDate
        LocalDate latestVisit = patient.getLastVisitDate();
        for (PatientEvent e : allEvents) {
            if (PatientEvent.TYPE_VISIT.equalsIgnoreCase(e.getType()) && e.getEventDate() != null && !e.getEventDate().isAfter(asOfDate)) {
                if (latestVisit == null || e.getEventDate().isAfter(latestVisit)) {
                    latestVisit = e.getEventDate();
                }
            }
        }
        long daysSinceVisit = latestVisit == null ? 999 : Math.max(0, ChronoUnit.DAYS.between(latestVisit, asOfDate));

        // Derived red-flag checks from contract
        if (breathlessness) {
            redFlagCodes.add(RF_CHEST_PAIN_BREATHLESSNESS);
        }
        if (maxPain > 0 && severePallor) {
            redFlagCodes.add(RF_PAIN_SEVERE_PALLOR);
        }
        if (feverDays >= 1 || recentInfection) {
            redFlagCodes.add(RF_ANY_FEVER_OR_INFECTION);
        }
        if (patient.getAge() < 2 && (severeIllnessPresent || feverDays >= 1 || breathlessness || severePallor || maxPain >= 6)) {
            redFlagCodes.add(RF_SEVERE_ILLNESS_UNDER_2);
        }

        // Phase 3 pathway-specific checks (pregnancy, child nutrition, snakebite, severe dehydration)
        RulesConfig.PregnancyThresholds pt = rules.getPregnancyThresholds() != null
                ? rules.getPregnancyThresholds() : new RulesConfig.PregnancyThresholds();
        boolean hasDangerSign = feverDays >= 1 || recentInfection || breathlessness || severePallor || maxPain >= 7;
        for (PatientEvent e : recentEvents) {
            String type = e.getType() == null ? "" : e.getType();
            if (PatientEvent.TYPE_SNAKEBITE.equalsIgnoreCase(type)) {
                redFlagCodes.add(RF_SNAKEBITE);
            }
            if (PatientEvent.TYPE_FEVER_CASE.equalsIgnoreCase(type)) {
                int days = e.getFeverDays() != null && e.getFeverDays() > 0 ? e.getFeverDays() : 1;
                feverDays = Math.max(feverDays, days);
                hasDangerSign = true;
            }
            Map<String, Object> d = e.getDetails();
            if (d != null) {
                if (patient.isPregnant()) {
                    double sys = toDouble(d.get("bpSystolic"));
                    double dia = toDouble(d.get("bpDiastolic"));
                    if ((sys >= pt.getSystolicHighMmHg()) || (dia >= pt.getDiastolicHighMmHg())) {
                        redFlagCodes.add(RF_PREGNANCY_HIGH_BP);
                    }
                    if (Boolean.TRUE.equals(d.get("convulsions"))) redFlagCodes.add(RF_PREGNANCY_CONVULSIONS);
                    if (Boolean.TRUE.equals(d.get("heavyBleeding"))) redFlagCodes.add(RF_PREGNANCY_HEAVY_BLEEDING);
                    if (Boolean.TRUE.equals(d.get("reducedFetalMovement"))) redFlagCodes.add(RF_PREGNANCY_REDUCED_FETAL);
                    if (Boolean.TRUE.equals(d.get("visualDisturbance")) || Boolean.TRUE.equals(d.get("severeHeadache"))) {
                        redFlagCodes.add(RF_PREGNANCY_HEADACHE_VISION);
                    }
                }
                if ("SEVERE".equalsIgnoreCase(String.valueOf(d.get("hydrationLevel")))) {
                    redFlagCodes.add(RF_SEVERE_DEHYDRATION);
                }
                if (d.get("muacCm") != null) {
                    double m = toDouble(d.get("muacCm"));
                    if (m > 0 && "SAM".equals(classifyMuac(m, rules)) && hasDangerSign) {
                        redFlagCodes.add(RF_SAM_DANGER_SIGNS);
                    }
                }
            }
        }
        if (patient.getAge() <= 5 && patient.getMuacCm() != null && "SAM".equals(classifyMuac(patient.getMuacCm(), rules)) && hasDangerSign) {
            redFlagCodes.add(RF_SAM_DANGER_SIGNS);
        }

        return new ExtractedFeatures(
                feverDays,
                maxPain,
                lowFluid,
                recentInfection,
                missedDoses,
                daysSinceVisit,
                patient.getPriorCrises12m(),
                extremeTemp,
                pallorOrYellow,
                breathlessness,
                maxTempC,
                new ArrayList<>(redFlagCodes)
        );
    }

    public RiskSnapshot evaluate(Patient patient, List<PatientEvent> allEvents, RulesConfig rules, LocalDate asOfDate) {
        ExtractedFeatures f = extractFeatures(patient, allEvents, rules, asOfDate);
        return evaluateFeatures(patient.getId(), f, rules);
    }

    public RiskSnapshot evaluateFeatures(String patientId, ExtractedFeatures f, RulesConfig rules) {
        RiskSnapshot snapshot = new RiskSnapshot();
        snapshot.setPatientId(patientId);
        snapshot.setRulesVersion(rules.getVersion());
        snapshot.setComputedAt(Instant.now());

        Map<String, RulesConfig.RedFlagRule> enabledRedFlags = rules.getRedFlags().stream()
                .filter(RulesConfig.RedFlagRule::isEnabled)
                .collect(Collectors.toMap(r -> r.getId().toLowerCase(Locale.ROOT), r -> r, (a, b) -> a, LinkedHashMap::new));

        List<String> matchedRedFlagLabels = new ArrayList<>();
        for (String code : f.triggeredRedFlags()) {
            RulesConfig.RedFlagRule rule = enabledRedFlags.get(code.toLowerCase(Locale.ROOT));
            if (rule != null) {
                matchedRedFlagLabels.add(rule.getLabel());
            }
        }

        // RED_FLAG ALWAYS runs FIRST and bypasses scoring & ML
        if (!matchedRedFlagLabels.isEmpty()) {
            snapshot.setLevel(RiskSnapshot.Level.RED_FLAG);
            snapshot.setScore(0);
            snapshot.setRedFlagReasons(matchedRedFlagLabels);
            snapshot.setRedFlagMessage(rules.getRedFlagMessage() != null ? rules.getRedFlagMessage() : "Refer Immediately");
            snapshot.setSummaryReason(snapshot.getRedFlagMessage() + ": " + String.join("; ", matchedRedFlagLabels));
            return snapshot;
        }

        // Otherwise evaluate additive illustrative rules
        List<RiskSnapshot.FiredRule> fired = new ArrayList<>();
        int totalScore = 0;

        for (RulesConfig.WeightRule w : rules.getWeights()) {
            boolean matches = matchesWeightRule(w, f);
            if (matches) {
                String detail = describeFeature(w.getField(), f);
                fired.add(new RiskSnapshot.FiredRule(w.getId(), w.getLabel(), w.getPoints(), detail));
                totalScore += w.getPoints();
            }
        }

        snapshot.setScore(totalScore);
        snapshot.setFiredRules(fired);

        RulesConfig.Thresholds t = rules.getThresholds();
        if (totalScore >= t.getHighMin()) {
            snapshot.setLevel(RiskSnapshot.Level.HIGH);
        } else if (totalScore > t.getLowMax()) {
            snapshot.setLevel(RiskSnapshot.Level.MODERATE);
        } else {
            snapshot.setLevel(RiskSnapshot.Level.LOW);
        }

        if (fired.isEmpty()) {
            snapshot.setSummaryReason("No active risk signals in last " + rules.getLookbackDays() + " days");
        } else {
            snapshot.setSummaryReason(
                    fired.stream()
                            .sorted(Comparator.comparingInt(RiskSnapshot.FiredRule::getPoints).reversed())
                            .limit(2)
                            .map(RiskSnapshot.FiredRule::getLabel)
                            .collect(Collectors.joining("; "))
            );
        }
        return snapshot;
    }

    private boolean matchesWeightRule(RulesConfig.WeightRule rule, ExtractedFeatures f) {
        String field = rule.getField();
        String op = rule.getOperator();
        if (field == null || op == null) return false;

        Object actual = switch (field) {
            case "feverDays" -> f.feverDays();
            case "painScore" -> f.painScore();
            case "lowFluid" -> f.lowFluid();
            case "recentInfection" -> f.recentInfection();
            case "missedDoses14d" -> f.missedDoses14d();
            case "daysSinceVisit" -> f.daysSinceVisit();
            case "priorCrises12m" -> f.priorCrises12m();
            case "extremeTemperature" -> f.extremeTemperature();
            case "pallorOrYellowEyes" -> f.pallorOrYellowEyes();
            default -> null;
        };
        if (actual == null) return false;

        return switch (op) {
            case "==" -> {
                if (actual instanceof Boolean b && rule.getValue() instanceof Boolean expected) {
                    yield b.equals(expected);
                }
                yield String.valueOf(actual).equalsIgnoreCase(String.valueOf(rule.getValue()));
            }
            case ">=" -> toDouble(actual) >= toDouble(rule.getValue());
            case ">" -> toDouble(actual) > toDouble(rule.getValue());
            case "between" -> {
                double val = toDouble(actual);
                yield rule.getMin() != null && rule.getMax() != null && val >= rule.getMin() && val <= rule.getMax();
            }
            case "between_exclusive_lower" -> {
                double val = toDouble(actual);
                yield rule.getMin() != null && rule.getMax() != null && val > rule.getMin() && val <= rule.getMax();
            }
            default -> false;
        };
    }

    private double toDouble(Object v) {
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception ex) { return 0.0; }
    }

    private String describeFeature(String field, ExtractedFeatures f) {
        return switch (field) {
            case "feverDays" -> f.feverDays() + " day(s)";
            case "painScore" -> "Pain " + f.painScore() + "/10";
            case "lowFluid" -> "Low fluid intake";
            case "recentInfection" -> "Infection reported";
            case "missedDoses14d" -> f.missedDoses14d() + " missed dose(s) in 14d";
            case "daysSinceVisit" -> f.daysSinceVisit() + " day(s) since last visit";
            case "priorCrises12m" -> f.priorCrises12m() + " prior crisis episode(s) in 12m";
            case "extremeTemperature" -> String.format(Locale.ROOT, "%.1f°C recorded", f.maxTempC());
            case "pallorOrYellowEyes" -> "Observed in recent visit/event";
            default -> "";
        };
    }
}
