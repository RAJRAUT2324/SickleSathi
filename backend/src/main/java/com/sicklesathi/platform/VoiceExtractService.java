package com.sicklesathi.platform;

import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic multilingual (EN / MR / HI) voice transcript keyword extractor for SCD signs.
 * Suggests structured visit fields as editable chips; ASHA always confirms before saving.
 */
@Service
public class VoiceExtractService {

    public record ExtractedVoiceFields(
            List<String> symptoms,
            Integer feverDays,
            Integer painScore,
            boolean lowFluid,
            boolean breathlessness,
            boolean pallorOrYellowEyes,
            boolean missedDose,
            String language,
            String sourceMode,
            String disclaimer
    ) {}

    private static final Pattern DAYS_PATTERN = Pattern.compile("(\\d{1,2})\\s*(?:days?|दिवस|दिन)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    public ExtractedVoiceFields extract(String transcript, String lang) {
        String raw = transcript == null ? "" : transcript.trim();
        String lower = raw.toLowerCase(Locale.ROOT);
        Set<String> symptoms = new LinkedHashSet<>();

        boolean fever = containsAny(lower, "fever", "temp", "hot", "ताप", "बुखार", "गरम");
        boolean pain = containsAny(lower, "pain", "ache", "hurt", "दुखत", "वेदना", "दर्द", "दुखणे");
        boolean severePain = containsAny(lower, "severe pain", "तीव्र वेदना", "बहुत दर्द", "खूप दुखत", "heavy pain");
        boolean lowFluid = containsAny(lower, "low fluid", "dehydrat", "no water", "less water", "कमी पाणी", "पाणी कमी", "कम पानी", "तहान");
        boolean breathlessness = containsAny(lower, "breath", "chest pain", "cough", "श्वास", "छातीत दुखणे", "सांस", "सीने में दर्द");
        boolean pallor = containsAny(lower, "pale", "pallor", "yellow eyes", "jaundice", "फिकट", "पिवळे डोळे", "कावीळ", "पीला", "पीले आँख", "पीलापन");
        boolean infection = containsAny(lower, "infection", "swelling", "संसर्ग", "सूज", "संक्रमण", "सूजन");
        boolean missedDose = containsAny(lower, "missed dose", "skipped", "forgot medicine", "गोळी चुकली", "औषध विसरल", "दवा भूल", "खुराक छूटी");

        if (fever) symptoms.add("fever");
        if (pain || severePain) symptoms.add("pain");
        if (lowFluid) symptoms.add("low_fluid");
        if (infection) symptoms.add("infection");
        if (breathlessness) symptoms.add("breathlessness");
        if (pallor) symptoms.add("pallor");
        if (missedDose) symptoms.add("missed_dose");

        Integer feverDays = null;
        if (fever) {
            Matcher dm = DAYS_PATTERN.matcher(raw);
            feverDays = dm.find() ? safeInt(dm.group(1), 1, 30) : 1;
        }

        Integer painScore = null;
        if (severePain) painScore = 8;
        else if (pain) painScore = 5;

        return new ExtractedVoiceFields(
                new ArrayList<>(symptoms),
                feverDays,
                painScore,
                lowFluid,
                breathlessness,
                pallor,
                missedDose,
                lang != null ? lang : "en",
                "deterministic_keyword_dictionary",
                "Suggested fields only — ASHA must confirm before saving."
        );
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String n : needles) {
            if (haystack.contains(n.toLowerCase(Locale.ROOT))) return true;
        }
        return false;
    }

    private Integer safeInt(String s, int min, int max) {
        try {
            int v = Integer.parseInt(s);
            return (v >= min && v <= max) ? v : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
