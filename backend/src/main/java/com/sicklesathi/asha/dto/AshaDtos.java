package com.sicklesathi.asha.dto;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.service.WeatherService;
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
            String notes,
            Map<String, Object> details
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
            String rulesDisclaimer,
            String phc,
            List<Patient.VaccinationRecord> vaccinations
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

    public record PatientListItemDto(
            String id,
            String syntheticId,
            String name,
            int age,
            String sex,
            String village,
            String district,
            String phc,
            String genotype,
            boolean geneticConsentGranted,
            boolean onHydroxyurea,
            boolean isPregnant,
            Integer trimester,
            LocalDate lastVisitDate,
            LocalDate nextDueDate,
            boolean overdue,
            RiskSnapshot.Level level,
            int score,
            String reason,
            String abhaId,
            String provisionalId,
            int openTaskCount,
            boolean hasActiveReferral
    ) {}

    public record PagedPatientsResponse(
            List<PatientListItemDto> items,
            long total,
            int page,
            int size,
            int totalPages,
            String scope,
            boolean broaderScopeAllowed,
            boolean demoBanner
    ) {}

    public record VillageCountDto(
            String village,
            String district,
            long patients,
            long redFlags,
            long highRisk,
            long overdue
    ) {}

    public record DistrictSummaryDto(
            String district,
            long patients,
            long redFlags,
            long highRisk,
            long overdue,
            List<VillageCountDto> villages
    ) {}

    public record TodaySummaryDto(
            long referNow,
            long highRisk,
            long dueToday,
            long visitsDoneThisMonth,
            String village,
            LocalDate date
    ) {}

    public record MonthlyVisitCount(
            String month, // YYYY-MM
            String label, // e.g. Jan
            int count
    ) {}

    public record UpcomingScheduleItem(
            String key,
            String title,
            LocalDate dueDate,
            String status, // OVERDUE | DUE_SOON | SCHEDULED | NOT_APPLICABLE
            long daysDelta,
            int intervalDays
    ) {}

    public record VisitsScheduleResponse(
            String patientId,
            int visitsThisMonth,
            double averagePerMonth,
            long longestGapDays,
            List<MonthlyVisitCount> monthlyCounts,
            List<UpcomingScheduleItem> upcomingSchedule,
            List<PatientEvent> pastVisits
    ) {}

    public record RiskAssessmentResponse(
            String patientId,
            RiskSnapshot.Level level,
            int score,
            String redFlagMessage,
            List<String> redFlagReasons,
            List<RiskSnapshot.FiredRule> firedRules,
            String rulesVersion,
            String disclaimer,
            RulesConfig.Thresholds thresholds,
            RiskSnapshot.MlSecondOpinion mlSecondOpinion,
            RiskSnapshot.RagExplanation explanation,
            String mlComparisonStatus, // AGREE | DISAGREE | RED_FLAG_OVERRIDE | ML_UNAVAILABLE
            Instant lastMlComputedAt,
            WeatherService.WeatherContextDto weatherContext
    ) {}

    public record AgentAskRequest(
            @NotBlank(message = "question is required") String question,
            String lang
    ) {}

    public record AgentMessageDto(
            String id,
            String patientId,
            String askedBy,
            String question,
            String answer,
            List<RiskSnapshot.Citation> citations,
            String language,
            String sourceMode,
            String disclaimer,
            boolean noGuidelineMatch,
            Instant createdAt
    ) {}

    public record NewHouseholdInput(
            String headName,
            String village,
            String district
    ) {}

    public record CreatePatientRequest(
            @NotBlank(message = "Full name is required") String name,
            @NotNull(message = "Age is required") @Min(value = 0, message = "Age must be between 0 and 120") @Max(value = 120, message = "Age must be between 0 and 120") Integer age,
            @NotBlank(message = "Sex is required") String sex,
            @NotBlank(message = "District is required") String district,
            @NotBlank(message = "Village is required") String village,
            String phone,
            @NotBlank(message = "Genotype is required") String genotype,
            Boolean onHydroxyurea,
            Boolean isPregnant,
            @Min(value = 0, message = "Prior crises cannot be negative") @Max(value = 50, message = "Prior crises seems invalid") Integer priorCrises12m,
            LocalDate lastVisitDate,
            String abhaId,
            String provisionalId,
            String householdId,
            NewHouseholdInput newHousehold,
            String assignedAsha,
            String phc,
            @NotNull(message = "Care-record consent confirmation is required") Boolean careConsentGranted,
            Boolean geneticConsentGranted
    ) {}

    public record CreatePatientResponse(
            String id,
            String syntheticId,
            String provisionalId,
            String abhaId,
            String name,
            int age,
            String sex,
            String district,
            String village,
            String phc,
            String householdId,
            String assignedAsha,
            String genotype,
            boolean geneticConsentGranted,
            boolean careConsentGranted,
            boolean onHydroxyurea,
            boolean isPregnant,
            int priorCrises12m,
            LocalDate lastVisitDate,
            String source,
            RiskSnapshot.Level riskLevel,
            int riskScore,
            int tasksCreated
    ) {}

    public record AshaUserOptionDto(
            String id,
            String username,
            String name,
            String village,
            String district,
            String phc
    ) {}
}
