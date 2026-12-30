package com.sicklesathi.asha;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.asha.service.PatientRegistrationValidator;
import com.sicklesathi.common.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class PatientRegistrationValidationTest {

    private AshaDtos.CreatePatientRequest validRequest(String name, String phone, String abhaId, Boolean careConsent) {
        return new AshaDtos.CreatePatientRequest(
                name,
                24,
                "F",
                "Wardha",
                "Wardha",
                phone,
                "SS",
                true,
                false,
                2,
                LocalDate.now().minusDays(10),
                abhaId,
                null,
                null,
                null,
                "asha1",
                "Wardha Rural PHC",
                careConsent,
                true
        );
    }

    @Test
    void acceptsValidSyntheticPatientAnd14DigitAbha() {
        assertDoesNotThrow(() -> PatientRegistrationValidator.validate(
                validRequest("Sunita Gavhane", "9876543210", "91-1234-5678-9012", true)
        ));
    }

    @Test
    void rejectsAadhaarLike12DigitsInAnyField() {
        assertTrue(PatientRegistrationValidator.containsAadhaarLikeNumber("123456789012"));
        assertTrue(PatientRegistrationValidator.containsAadhaarLikeNumber("1234 5678 9012"));
        assertTrue(PatientRegistrationValidator.containsAadhaarLikeNumber("1234-5678-9012"));
        assertFalse(PatientRegistrationValidator.containsAadhaarLikeNumber("91-1234-5678-9012"));
        assertFalse(PatientRegistrationValidator.containsAadhaarLikeNumber("9876543210"));
        assertFalse(PatientRegistrationValidator.containsAadhaarLikeNumber("PROV-1042"));

        ApiException exInName = assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(validRequest("Test 1234 5678 9012", null, null, true)));
        assertEquals(HttpStatus.BAD_REQUEST, exInName.getStatus());
        assertEquals("AADHAAR_NOT_ALLOWED", exInName.getCode());

        ApiException exInAbha = assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(validRequest("Asha Demo", null, "123456789012", true)));
        assertEquals("AADHAAR_NOT_ALLOWED", exInAbha.getCode());

        ApiException exInHousehold = assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(new AshaDtos.CreatePatientRequest(
                        "Asha Demo", 20, "F", "Wardha", "Wardha", null, "Carrier",
                        false, false, 0, null, null, null, null,
                        new AshaDtos.NewHouseholdInput("Head 1234-5678-9012", "Wardha", "Wardha"),
                        null, null, true, false
                )));
        assertEquals("AADHAAR_NOT_ALLOWED", exInHousehold.getCode());
    }

    @Test
    void rejectsMissingCareConsent() {
        ApiException ex = assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(validRequest("Demo Patient", null, null, false)));
        assertEquals("CONSENT_REQUIRED", ex.getCode());
    }

    @Test
    void rejectsInvalidPhoneAgeGenotypeAndFutureDate() {
        assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(validRequest("Demo Patient", "12345", null, true)));

        assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(new AshaDtos.CreatePatientRequest(
                        "Demo Patient", 150, "F", "Wardha", "Wardha", null, "SS",
                        false, false, 0, null, null, null, null, null, null, null, true, false
                )));

        assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(new AshaDtos.CreatePatientRequest(
                        "Demo Patient", 25, "F", "Wardha", "Wardha", null, "INVALID",
                        false, false, 0, null, null, null, null, null, null, null, true, false
                )));

        assertThrows(ApiException.class, () ->
                PatientRegistrationValidator.validate(new AshaDtos.CreatePatientRequest(
                        "Demo Patient", 25, "F", "Wardha", "Wardha", null, "Unknown",
                        false, false, 0, LocalDate.now().plusDays(1), null, null, null, null, null, null, true, false
                )));
    }

    @Test
    void normalizesSupportedGenotypes() {
        assertEquals("SS", PatientRegistrationValidator.normalizeGenotype("ss"));
        assertEquals("SC", PatientRegistrationValidator.normalizeGenotype("SC"));
        assertEquals("Sbeta0", PatientRegistrationValidator.normalizeGenotype("sbeta0"));
        assertEquals("Carrier", PatientRegistrationValidator.normalizeGenotype("Carrier"));
        assertEquals("Unknown", PatientRegistrationValidator.normalizeGenotype("unknown"));
        assertNull(PatientRegistrationValidator.normalizeGenotype("XYZ"));
    }
}
