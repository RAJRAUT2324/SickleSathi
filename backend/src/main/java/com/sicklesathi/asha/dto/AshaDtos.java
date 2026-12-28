package com.sicklesathi.asha.dto;

import com.sicklesathi.common.model.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class AshaDtos {

    public record LoginRequest(
            @NotBlank(message = "Username is required") String username,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record LoginResponse(
            String token,
            String userId,
            String username,
            String name,
            String role,
            String village,
            String phc,
            String district,
            String language
    ) {}

    public record ConsentRequest(
            @NotBlank(message = "patientId is required") String patientId,
            @NotBlank(message = "purpose is required") String purpose,
            @NotNull(message = "granted is required") Boolean granted
    ) {}

    public record CreateEventRequest(
            @NotBlank(message = "patientId is required") String patientId,
            @NotBlank(message = "type is required") String type,
            LocalDate eventDate,
            @Min(0) @Max(10) Integer severity,
            String missedDoseReason,
            boolean syncedFromOffline,
            String clientEventId,
            Integer feverDays,
            Double maxTempC,
            boolean yellowEyes,
            boolean severePallor,
            List<String> redFlagCodes,
            String notes
    ) {}

    public record SyncBatchRequest(
            @NotNull(message = "events list is required") List<CreateEventRequest> events
    ) {}

    public record SyncBatchResponse(
            int syncedCount,
            int skippedDuplicateCount,
            int failedCount,
            List<String> errors,
            List<PriorityListItem> priorityList
    ) {}

    public record PriorityListItem(
            String patientId,
            String syntheticId,
            String name,
            int age,
            String sex,
            String village,
            String district,
            boolean onHydroxyurea,
            boolean isPregnant,
            Integer trimester,
            LocalDate lastVisitDate,
            String phcPhone,
            RiskSnapshot.Level level,
            int score,
            String reason,
            String redFlagMessage,
            List<String> redFlagReasons,
            List<RiskSnapshot.FiredRule> firedRules,
            RiskSnapshot.MlSecondOpinion mlSecondOpinion,
            boolean hasActiveReferral,
            String activeReferralId,
            String activeReferralStatus,
            boolean activeReferralEscalated,
            int openTaskCount,
            boolean hasUnscreenedSiblings
    ) {}

    public record PatientDetailResponse(
            String id,
            String syntheticId,
            String name,
            int age,
            String sex,
            String village,
            String district,
            String genotype, // null/masked unless GENETIC_RESULTS consent is granted
            boolean geneticConsentGranted,
            boolean onHydroxyurea,
            boolean isPregnant,
            Integer trimester,
            String householdId,
            LocalDate lastVisitDate,
            LocalDate lastCbcDate,
            int priorCrises12m,
            String abhaId,
            String provisionalId,
            String phcPhone,
            RiskSnapshot latestRisk,
            List<TaskItem> tasks,
            List<Referral> referrals,
            List<Consent> consents,
            Household household,
            String rulesDisclaimer
    ) {}

    public record TimelineResponse(
            String patientId,
            List<PatientEvent> events,
            List<RiskSnapshot> riskHistory
    ) {}

    public record UpdateTaskRequest(
            @NotNull(message = "status is required") TaskItem.Status status,
            String notes
    ) {}

    public record CreateReferralRequest(
            @NotBlank(message = "patientId is required") String patientId,
            @NotBlank(message = "reason is required") String reason,
            String notes
    ) {}

    public record UpdateReferralRequest(
            @NotNull(message = "status is required") Referral.Status status,
            String notes
    ) {}

    public record CounselingRequest(
            String person1Id,
            String person2Id,
            @NotBlank(message = "status1 is required") String status1,
            @NotBlank(message = "status2 is required") String status2,
            @NotNull(message = "consentPerson1 is required") Boolean consentPerson1,
            @NotNull(message = "consentPerson2 is required") Boolean consentPerson2,
            boolean referToCounselor
    ) {}

    public record CounselingResponse(
            String sessionId,
            String status1,
            String status2,
            Map<String, Double> outcomeProbabilities,
            String plainLanguageExplanation,
            boolean referredToCounselor,
            Instant createdAt
    ) {}

    public record PregnancyResponse(
            String patientId,
            boolean isPregnant,
            Integer trimester
    ) {}

    public record PregnancyUpdateRequest(
            @NotNull(message = "isPregnant is required") Boolean isPregnant,
            @Min(1) @Max(3) Integer trimester
    ) {}
}
