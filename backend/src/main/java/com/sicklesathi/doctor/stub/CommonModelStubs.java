package com.sicklesathi.doctor.stub;

import java.time.Instant;
import java.util.List;

/**
 * Minimal model stubs matching the SickleSathi Shared Contract collections.
 * TODO: Replace all classes here with imports from com.sicklesathi.common.model once merged to main.
 */
public final class CommonModelStubs {

    private CommonModelStubs() {}

    public record PatientDoc(
        String id,
        String syntheticId,
        String name,
        double age,
        String sex,
        String village,
        String phc,
        String district,
        String genotype,
        boolean onHydroxyurea,
        boolean isPregnant,
        Integer trimester,
        String householdId,
        Instant lastVisitDate,
        String abhaId,
        String provisionalId
    ) {}

    public record HouseholdDoc(
        String id,
        String village,
        List<String> members,
        List<String> unscreenedMembers
    ) {}

    public record EventDoc(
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

    public record RiskSnapshotDoc(
        String id,
        String patientId,
        int score,
        String level,
        List<String> firedRules,
        int rulesVersion,
        String mlSecondOpinion,
        Instant computedAt
    ) {}

    public record TaskDoc(
        String id,
        String patientId,
        String type,
        Instant dueDate,
        String status,
        String assignedTo
    ) {}

    public record ReferralDoc(
        String id,
        String patientId,
        String reason,
        String status,
        Instant referredAt,
        Instant reachedAt,
        Instant admittedAt,
        Instant dischargedAt,
        boolean escalated
    ) {}

    public record ConsentDoc(
        String id,
        String patientId,
        String purpose,
        boolean granted,
        Instant grantedAt
    ) {}

    public record RuleWeightDoc(
        String key,
        String label,
        String category,
        String condition,
        int points
    ) {}

    public record RedFlagDoc(
        String key,
        String label,
        String message
    ) {}

    public record RuleThresholdsDoc(
        int lowMax,
        int moderateMax,
        int highMin
    ) {}

    public record RulesDoc(
        String id,
        int version,
        RuleThresholdsDoc thresholds,
        List<RuleWeightDoc> weights,
        List<RedFlagDoc> redFlags,
        String updatedBy,
        Instant updatedAt
    ) {}

    public record AuditLogDoc(
        String id,
        String userId,
        String action,
        String entity,
        String summary,
        Instant at
    ) {}
}
