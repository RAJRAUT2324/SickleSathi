package com.sicklesathi.common.service;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Builds compact coded SMS fallback payloads (strictly <= 160 chars, NO patient names or PII).
 * Format: <ver>|<patientRef>|<facilityCode>|<level>|<flagCodes>|<compactUtcTs>
 */
public final class SmsPayloadBuilder {
    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyMMddHHmm").withZone(ZoneOffset.UTC);

    private SmsPayloadBuilder() {}

    public static String build(String version, String patientRef, String facilityCode, String levelCode, List<String> flagCodes, Instant ts) {
        String v = (version == null || version.isBlank()) ? "SS1" : version.trim();
        String ref = sanitize(patientRef, 16, "REF");
        String fac = sanitize(facilityCode, 14, "PHC");
        String lvl = sanitize(levelCode, 10, "RED");
        String flags = (flagCodes == null || flagCodes.isEmpty())
                ? "GEN"
                : flagCodes.stream().map(c -> sanitize(c, 8, "RF")).distinct().limit(6).collect(Collectors.joining(","));
        String time = TS_FMT.format(ts != null ? ts : Instant.now());

        String payload = String.join("|", v, ref, fac, lvl, flags, time);
        return payload.length() <= 160 ? payload : payload.substring(0, 160);
    }

    private static String sanitize(String raw, int maxLen, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String clean = raw.toUpperCase().replaceAll("[^A-Z0-9_-]", "");
        if (clean.isEmpty()) return fallback;
        return clean.length() > maxLen ? clean.substring(0, maxLen) : clean;
    }
}
