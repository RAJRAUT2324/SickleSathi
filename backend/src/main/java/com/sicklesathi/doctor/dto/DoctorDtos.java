package com.sicklesathi.doctor.dto;

import com.sicklesathi.doctor.stub.CommonModelStubs.*;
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

    public record HandoverMissedDosesDto(
        long total,
        long forgot,
        long stockout,
        List<EventDoc> events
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
        RiskSnapshotDoc risk,
        String redFlagMessage,
        List<EventDoc> timeline90Days,
        HandoverMissedDosesDto missedDoses,
        List<TaskDoc> pendingTasks,
        List<ReferralViewDto> referralHistory,
        HandoverHouseholdDto household,
        Instant generatedAt,
        int rulesVersion
    ) {}

    public record RulesResponse(RulesDoc rules, List<AuditLogDoc> history) {}

    public record UpdateRulesRequest(
        List<RuleWeightDoc> weights,
        List<RedFlagDoc> redFlags,
        RuleThresholdsDoc thresholds,
        String changeNote
    ) {}
}
