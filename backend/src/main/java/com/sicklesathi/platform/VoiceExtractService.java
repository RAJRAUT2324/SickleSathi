package com.sicklesathi.platform;

import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic multilingual (EN / MR / HI) voice transcript keyword extractor.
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
            boolean snakebite,
            boolean severeDehydration,
            boolean pregnancyDangerSign,
            Integer bpSystolic,
            Integer bpDiastolic,
            Double muacCm,
            String language,
            String sourceMode,
            String disclaimer
    ) {}

    private static final Pattern BP_PATTERN = Pattern.compile("\\b(\\d{2,3})\\s*/\\s*(\\d{2,3})\\b");
    private static final Pattern DAYS_PATTERN = Pattern.compile("(\\d{1,2})\\s*(?:days?|दिवस|दिन)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern MUAC_PATTERN = Pattern.compile("(?:muac|बाजू|भुजा)[^0-9]{0,10}(\\d{1,2}(?:\\.\\d)?)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    public ExtractedVoiceFields extract(String transcript, String lang) {
        String raw = transcript == null ? "" : transcript.trim();
        String lower = raw.toLowerCase(Locale.ROOT);
        Set<String> symptoms = new LinkedHashSet<>();

        boolean fever = containsAny(lower, "fever", "temp", "hot", "ताप", "बुखार", "गरम");
        boolean pain = containsAny(lower, "pain", "ache", "hurt", "दुखत", "वेदना", "दर्द", "दुखणे");
        boolean severePain = containsAny(lower, "severe pain", "तीव्र वेदना", "बहुत दर्द", "खूप दुखत", "heavy pain");
        boolean lowFluid = containsAny(lower, "low fluid", "dehydrat", "no water", "less water", "कमी पाणी", "पाणी कमी", "कम पानी", "तहान");
        boolean severeDehydration = containsAny(lower, "severe dehydrat", "sunken eyes", "unable to drink", "पाणी पीत नाही", "खोल गेलेले डोळे", "गंभीर निर्जलीकरण", "पी नहीं पा");
        boolean breathlessness = containsAny(lower, "breath", "chest pain", "cough", "श्वास", "छातीत दुखणे", "सांस", "सीने में दर्द");
        boolean pallor = containsAny(lower, "pale", "pallor", "yellow eyes", "jaundice", "फिकट", "पिवळे डोळे", "कावीळ", "पीला", "पीले आँख", "पीलापन");
        boolean snakebite = containsAny(lower, "snake", "bite", "साप", "सर्पदंश", "सांप", "काटा");
        boolean pregDanger = containsAny(lower, "bleeding", "convulsion", "fit", "vision", "fetal", "रक्तस्त्राव", "झटके", "अंधारी", "खून बह", "दौरा", "धुंधला");
        boolean infection = containsAny(lower, "infection", "swelling", "संसर्ग", "सूज", "संक्रमण", "सूजन");

        if (fever) symptoms.add("fever");
        if (pain || severePain) symptoms.add("pain");
        if (lowFluid) symptoms.add("low_fluid");
        if (infection) symptoms.add("infection");
        if (breathlessness) symptoms.add("breathlessness");
        if (pallor) symptoms.add("pallor");
        if (snakebite) symptoms.add("SNAKEBITE");
        if (severeDehydration) symptoms.add("severe_dehydration");
        if (pregDanger) symptoms.add("pregnancy_danger_sign");

        Integer feverDays = null;
        if (fever) {
            Matcher dm = DAYS_PATTERN.matcher(raw);
            feverDays = dm.find() ? safeInt(dm.group(1), 1, 30) : 1;
        }

        Integer painScore = null;
        if (severePain) painScore = 8;
        else if (pain) painScore = 5;

        Integer sys = null, dia = null;
        Matcher bpm = BP_PATTERN.matcher(raw);
        if (bpm.find()) {
            sys = safeInt(bpm.group(1), 50, 260);
            dia = safeInt(bpm.group(2), 30, 160);
        }

        Double muac = null;
        Matcher mm = MUAC_PATTERN.matcher(raw);
        if (mm.find()) {
            try {
                double val = Double.parseDouble(mm.group(1));
                if (val >= 7.0 && val <= 25.0) muac = val;
            } catch (NumberFormatException ignored) {}
        }

        return new ExtractedVoiceFields(
                new ArrayList<>(symptoms),
                feverDays,
                painScore,
                lowFluid,
                breathlessness,
                pallor,
                snakebite,
                severeDehydration,
                pregDanger,
                sys,
                dia,
                muac,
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
