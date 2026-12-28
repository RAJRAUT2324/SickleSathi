package com.sicklesathi.doctor.dto;

import java.time.Instant;
import java.util.List;

/**
 * REST response and request DTOs for the SickleSathi Doctor Portal.
 * Shapes match frontend-doctor/src/types/contract.ts exactly.
 */
public final class DoctorDtos {

    private DoctorDtos() {}

    public record ApiErrorResponse(String error, String message) {}

    public record FilterOptionsDto(
        List<String> districts,
        List<PhcOptionDto> phcs,
        List<VillageOptionDto> villages
    ) {}

    public record PhcOptionDto(String name, String district) {}

    public record VillageOptionDto(String name, String phc, String district) {}

    public record OverviewSummaryDto(
        long totalPatients,
        long highRiskCount,
        long redFlagCount,
        long overdueFollowUps,
        long incompleteReferrals
    ) {}

    public record DoctorPatientRowDto(
        String id,
        String syntheticId,
        String name,
        double age,
        String sex,
        String village,
        String phc,
        String district,
        String genotype,
        boolean geneticConsentGranted,
        boolean onHydroxyurea,
        boolean isPregnant,
        Integer trimester,
        Instant lastVisitDate,
        int score,
        String riskLevel,
        List<String> firedRules,
        boolean redFlagTriggered,
        long overdueTasksCount,
        String activeReferralStatus
    ) {}

    public record DoctorOverviewResponse(
        OverviewSummaryDto summary,
        List<DoctorPatientRowDto> highestRiskPatients,
        FilterOptionsDto filterOptions,
        int rulesVersion
    ) {}

    public record VillageRiskBucketDto(
        String village,
        String phc,
        String district,
        long LOW,
        long MODERATE,
        long HIGH,
        long RED_FLAG
    ) {}

    public record WeeklyOverduePointDto(
        String week,
        String label,
        long overdueCount,
        long escalatedCount
    ) {}

    public record ReferralStatsDto(
        long total,
        long REFERRED,
        long REACHED,
        long ADMITTED,
        long DISCHARGED,
        long escalated,
        int completionRate
    ) {}

    public record MissedDoseReasonStatDto(
        String reason,
        long count,
        int percentage
    ) {}

    public record DoctorAnalyticsResponse(
        List<VillageRiskBucketDto> riskByVillage,
        List<WeeklyOverduePointDto> overdueByWeek,
        ReferralStatsDto referralStats,
        List<MissedDoseReasonStatDto> missedDoseReasons,
        List<DoctorPatientRowDto> pregnantPatients
    ) {}

    public record ReferralViewDto(
        String id,
        String patientId,
        String patientName,
        String syntheticId,
        String village,
        String phc,
        String district,
        String reason,
        String status,
        Instant referredAt,
        Instant reachedAt,
        Instant admittedAt,
        Instant dischargedAt,
        boolean escalated,
        String phcPhone,
        String riskLevel
    ) {}

    public record PagedResponseDto<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages
    ) {}

    public record HandoverPatientDto(
        String id,
        String syntheticId,
        String name,
        double age,
        String sex,
        String village,
        String phc,
        String district,
        String genotype,
        boolean geneticConsentGranted,
        boolean onHydroxyurea,
        boolean isPregnant,
        Integer trimester,
        Instant lastVisitDate,
        String abhaId,
        String provisionalId
    ) {}

    public record HandoverEventDto(
        String id,
        String patientId,
        String type,
        Instant eventDate,
        Instant enteredAt,
        Integer severity,
        String missedDoseReason,
        String notes,
        String recordedBy,
        boolean syncedFromOffline
    ) {}

    public record HandoverRiskSnapshotDto(
        String id,
        String patientId,
        int score,
        String level,
        List<String> firedRules,
        int rulesVersion,
        String mlSecondOpinion,
        Instant computedAt
    ) {}

    public record HandoverTaskDto(
        String id,
        String patientId,
        String type,
        Instant dueDate,
        String status,
        String assignedTo
    ) {}

    public record HandoverMissedDosesDto(
        long total,
        long forgot,
        long stockout,
        List<HandoverEventDto> events
    ) {}

    public record HandoverHouseholdDto(
        String id,
        int totalMembers,
        int screenedCount,
        int unscreenedCount,
        List<String> members,
        List<String> unscreenedMembers
    ) {}

    public record PatientHandoverResponse(
        HandoverPatientDto patient,
        HandoverRiskSnapshotDto risk,
        String redFlagMessage,
        List<HandoverEventDto> timeline90Days,
        HandoverMissedDosesDto missedDoses,
        List<HandoverTaskDto> pendingTasks,
        List<ReferralViewDto> referralHistory,
        HandoverHouseholdDto household,
        Instant generatedAt,
        int rulesVersion
    ) {}

    public record RuleWeightDto(
        String key,
        String label,
        String category,
        String condition,
        int points
    ) {}

    public record RedFlagDto(
        String key,
        String label,
        String message
    ) {}

    public record RuleThresholdsDto(
        int lowMax,
        int moderateMax,
        int highMin
    ) {}

    public record RulesViewDto(
        String id,
        int version,
        RuleThresholdsDto thresholds,
        List<RuleWeightDto> weights,
        List<RedFlagDto> redFlags,
        String updatedBy,
        Instant updatedAt
    ) {}

    public record AuditLogViewDto(
        String id,
        String userId,
        String action,
        String entity,
        String summary,
        Instant at
    ) {}

    public record RulesResponse(RulesViewDto rules, List<AuditLogViewDto> history) {}

    public record UpdateRulesRequest(
        List<RuleWeightDto> weights,
        List<RedFlagDto> redFlags,
        RuleThresholdsDto thresholds,
        String changeNote
    ) {}
}
