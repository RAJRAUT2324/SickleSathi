package com.sicklesathi.asha.service;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.common.exception.ApiException;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public final class PatientRegistrationValidator {

    private static final Pattern AADHAAR_PATTERN = Pattern.compile("(?<![\\d-])\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}(?![\\d-])");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\d{10}$");
    private static final Set<String> ALLOWED_SEX = Set.of("F", "M", "O");
    private static final Set<String> ALLOWED_GENOTYPES = Set.of("SS", "SC", "Sbeta0", "Carrier", "Unknown");

    private PatientRegistrationValidator() {}

    public static boolean containsAadhaarLikeNumber(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        String trimmed = value.trim();
        if (AADHAAR_PATTERN.matcher(trimmed).find()) {
            return true;
        }
        String digitsOnly = trimmed.replaceAll("\\D", "");
        return digitsOnly.length() == 12 && trimmed.matches("^[\\d\\s-]+$");
    }

    public static String normalizeGenotype(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "ss" -> "SS";
            case "sc" -> "SC";
            case "sbeta0", "s-beta0", "sbeta⁰" -> "Sbeta0";
            case "carrier", "as" -> "Carrier";
            case "unknown", "pending" -> "Unknown";
            default -> null;
        };
    }

    public static void validate(AshaDtos.CreatePatientRequest req) {
        if (req == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Request body is required.");
        }

        // Reject real-looking Aadhaar numbers (12 digits) in ANY text field
        List<String[]> fieldsToScan = List.of(
                new String[]{"name", req.name()},
                new String[]{"district", req.district()},
                new String[]{"village", req.village()},
                new String[]{"phone", req.phone()},
                new String[]{"abhaId", req.abhaId()},
                new String[]{"provisionalId", req.provisionalId()},
                new String[]{"assignedAsha", req.assignedAsha()},
                new String[]{"phc", req.phc()},
                new String[]{"householdId", req.householdId()},
                new String[]{"newHousehold.headName", req.newHousehold() != null ? req.newHousehold().headName() : null},
                new String[]{"newHousehold.village", req.newHousehold() != null ? req.newHousehold().village() : null},
                new String[]{"newHousehold.district", req.newHousehold() != null ? req.newHousehold().district() : null}
        );
        for (String[] pair : fieldsToScan) {
            if (containsAadhaarLikeNumber(pair[1])) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "AADHAAR_NOT_ALLOWED",
                        "Possible 12-digit Aadhaar number detected in field '" + pair[0] + "'. Demo uses synthetic data — do not enter real Aadhaar numbers."
                );
            }
        }

        if (req.name() == null || req.name().trim().length() < 2 || req.name().trim().length() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Full name must be between 2 and 100 characters.");
        }
        if (req.age() == null || req.age() < 0 || req.age() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Age must be between 0 and 120.");
        }
        String sex = req.sex() == null ? "" : req.sex().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_SEX.contains(sex)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Sex must be F, M, or O.");
        }
        if (req.district() == null || req.district().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "District is required.");
        }
        if (req.village() == null || req.village().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Village is required.");
        }
        if (req.phone() != null && !req.phone().isBlank() && !PHONE_PATTERN.matcher(req.phone().trim()).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Phone number must be exactly 10 digits.");
        }
        String normalizedGenotype = normalizeGenotype(req.genotype());
        if (normalizedGenotype == null || !ALLOWED_GENOTYPES.contains(normalizedGenotype)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Genotype must be one of: SS, SC, Sbeta0, Carrier, Unknown.");
        }
        int crises = req.priorCrises12m() != null ? req.priorCrises12m() : 0;
        if (crises < 0 || crises > 50) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Prior crises in 12 months must be between 0 and 50.");
        }
        if (req.lastVisitDate() != null && req.lastVisitDate().isAfter(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Last visit date cannot be in the future.");
        }
        if (req.newHousehold() != null && (req.householdId() == null || req.householdId().isBlank())) {
            if (req.newHousehold().headName() == null || req.newHousehold().headName().trim().length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "New household head name is required.");
            }
        }
        if (!Boolean.TRUE.equals(req.careConsentGranted())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CONSENT_REQUIRED", "Care-record consent is required before registering a patient.");
        }
    }
}
