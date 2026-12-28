package com.sicklesathi.common.service;

import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Service
public class CounselingService {

    public static final String NORMAL = "NORMAL";
    public static final String CARRIER = "CARRIER";
    public static final String DISEASE = "DISEASE";

    public Map<String, Double> calculateProbabilities(String rawStatus1, String rawStatus2) {
        String s1 = normalize(rawStatus1);
        String s2 = normalize(rawStatus2);

        String key1 = s1.compareTo(s2) <= 0 ? s1 : s2;
        String key2 = s1.compareTo(s2) <= 0 ? s2 : s1;
        String pair = key1 + "x" + key2;

        double disease;
        double carrier;
        double normal;

        switch (pair) {
            case "CARRIERxCARRIER" -> {
                disease = 25.0; carrier = 50.0; normal = 25.0;
            }
            case "CARRIERxDISEASE" -> {
                disease = 50.0; carrier = 50.0; normal = 0.0;
            }
            case "DISEASExDISEASE" -> {
                disease = 100.0; carrier = 0.0; normal = 0.0;
            }
            case "DISEASExNORMAL" -> {
                disease = 0.0; carrier = 100.0; normal = 0.0;
            }
            case "CARRIERxNORMAL" -> {
                disease = 0.0; carrier = 50.0; normal = 50.0;
            }
            case "NORMALxNORMAL" -> {
                disease = 0.0; carrier = 0.0; normal = 100.0;
            }
            default -> throw new IllegalArgumentException("Unsupported status pairing: " + s1 + " x " + s2);
        }

        Map<String, Double> result = new LinkedHashMap<>();
        result.put("disease", disease);
        result.put("carrier", carrier);
        result.put("normal", normal);
        return result;
    }

    public String plainLanguageSummary(Map<String, Double> probs) {
        double disease = probs.getOrDefault("disease", 0.0);
        double carrier = probs.getOrDefault("carrier", 0.0);
        double normal = probs.getOrDefault("normal", 0.0);

        return String.format(
                Locale.ROOT,
                "For each pregnancy, there is a %.0f%% chance the child may have sickle cell disease, %.0f%% chance of being a carrier (trait), and %.0f%% chance of being unaffected. Please speak with a trained genetic counselor for personal guidance.",
                disease, carrier, normal
        );
    }

    private String normalize(String s) {
        if (s == null) throw new IllegalArgumentException("Status is required (NORMAL, CARRIER, or DISEASE)");
        String upper = s.trim().toUpperCase(Locale.ROOT);
        return switch (upper) {
            case "NORMAL", "AA", "UNAFFECTED" -> NORMAL;
            case "CARRIER", "AS", "TRAIT" -> CARRIER;
            case "DISEASE", "SS", "SC", "SBETA0", "HBSS", "HBSC", "HBS_BETA_THAL" -> DISEASE;
            default -> throw new IllegalArgumentException("Invalid status value: " + s + ". Expected NORMAL, CARRIER, or DISEASE.");
        };
    }
}
