package com.sicklesathi.doctor;

import static org.junit.jupiter.api.Assertions.*;

import com.sicklesathi.doctor.dto.DoctorDtos.*;
import com.sicklesathi.doctor.service.DoctorAnalyticsCalculator;
import com.sicklesathi.doctor.stub.CommonModelStubs.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class DoctorAnalyticsCalculatorTest {

    private static final Instant NOW = Instant.parse("2026-12-28T00:00:00Z");

    @Test
    void computesRiskByVillageCounts() {
        List<PatientDoc> patients = List.of(
            new PatientDoc("p1", "SYN-1", "A", 12, "F", "Saoli", "PHC Mul", "Chandrapur", "SS", true, false, null, "h1", NOW, null, null),
            new PatientDoc("p2", "SYN-2", "B", 24, "F", "Saoli", "PHC Mul", "Chandrapur", "SC", false, true, 2, "h2", NOW, null, null),
            new PatientDoc("p3", "SYN-3", "C", 1, "M", "Rajgad", "PHC Mul", "Chandrapur", "SS", false, false, null, "h3", NOW, null, null)
        );
        Map<String, RiskSnapshotDoc> risks = Map.of(
            "p1", new RiskSnapshotDoc("r1", "p1", 8, "HIGH", List.of("pain_7_plus"), 3, null, NOW),
            "p2", new RiskSnapshotDoc("r2", "p2", 2, "LOW", List.of(), 3, null, NOW),
            "p3", new RiskSnapshotDoc("r3", "p3", 0, "RED_FLAG", List.of("severe_illness_under_2"), 3, null, NOW)
        );

        List<VillageRiskBucketDto> buckets = DoctorAnalyticsCalculator.computeRiskByVillage(patients, risks);
        assertEquals(2, buckets.size());

        VillageRiskBucketDto rajgad = buckets.get(0);
        assertEquals("Rajgad", rajgad.village());
        assertEquals(1, rajgad.RED_FLAG());

        VillageRiskBucketDto saoli = buckets.get(1);
        assertEquals("Saoli", saoli.village());
        assertEquals(1, saoli.LOW());
        assertEquals(1, saoli.HIGH());
    }

    @Test
    void computesOverdueByWeekAcrossTwelveWeeksExcludingDone() {
        List<TaskDoc> tasks = List.of(
            new TaskDoc("t1", "p1", "overdue_visit", NOW.minus(2, ChronoUnit.DAYS), "OPEN", "asha1"),
            new TaskDoc("t2", "p1", "missed_dose", NOW.minus(3, ChronoUnit.DAYS), "ESCALATED", "asha1"),
            new TaskDoc("t3", "p1", "cbc_due", NOW.minus(4, ChronoUnit.DAYS), "DONE", "asha1"),
            new TaskDoc("t4", "p2", "overdue_visit", NOW.minus(10, ChronoUnit.DAYS), "OPEN", "asha1")
        );

        List<WeeklyOverduePointDto> series =
            DoctorAnalyticsCalculator.computeOverdueByWeek(tasks, Set.of("p1"), NOW);

        assertEquals(12, series.size());
        WeeklyOverduePointDto latestWeek = series.get(11);
        assertEquals(2, latestWeek.overdueCount());
        assertEquals(1, latestWeek.escalatedCount());
    }

    @Test
    void computesReferralStatsAndCompletionRate() {
        List<ReferralDoc> refs = List.of(
            new ReferralDoc("r1", "p1", "reason", "DISCHARGED", NOW, NOW, NOW, NOW, false),
            new ReferralDoc("r2", "p1", "reason", "REFERRED", NOW, null, null, null, true),
            new ReferralDoc("r3", "p1", "reason", "REACHED", NOW, NOW, null, null, false),
            new ReferralDoc("r4", "p1", "reason", "DISCHARGED", NOW, NOW, NOW, NOW, false),
            new ReferralDoc("r5", "p9", "outside", "REFERRED", NOW, null, null, null, true)
        );

        ReferralStatsDto stats = DoctorAnalyticsCalculator.computeReferralStats(refs, Set.of("p1"));
        assertEquals(4, stats.total());
        assertEquals(2, stats.DISCHARGED());
        assertEquals(1, stats.REFERRED());
        assertEquals(1, stats.REACHED());
        assertEquals(1, stats.escalated());
        assertEquals(50, stats.completionRate());
    }

    @Test
    void computesMissedDoseReasonSplit() {
        List<EventDoc> events = List.of(
            new EventDoc("e1", "p1", "missed_dose", NOW, NOW, null, "stockout", "", "asha1", false),
            new EventDoc("e2", "p1", "missed_dose", NOW, NOW, null, "stockout", "", "asha1", false),
            new EventDoc("e3", "p1", "missed_dose", NOW, NOW, null, "stockout", "", "asha1", false),
            new EventDoc("e4", "p1", "missed_dose", NOW, NOW, null, "forgot", "", "asha1", false),
            new EventDoc("e5", "p1", "fever", NOW, NOW, null, null, "", "asha1", false)
        );

        List<MissedDoseReasonStatDto> stats =
            DoctorAnalyticsCalculator.computeMissedDoseReasons(events, Set.of("p1"));

        assertEquals("forgot", stats.get(0).reason());
        assertEquals(1, stats.get(0).count());
        assertEquals(25, stats.get(0).percentage());

        assertEquals("stockout", stats.get(1).reason());
        assertEquals(3, stats.get(1).count());
        assertEquals(75, stats.get(1).percentage());
    }

    @Test
    void gatesGenotypeBehindConsentAndEnforcesRedFlagMessage() {
        assertEquals("SS", DoctorAnalyticsCalculator.gateGenotype("SS", true));
        assertNull(DoctorAnalyticsCalculator.gateGenotype("SS", false));

        RiskSnapshotDoc redFlag = new RiskSnapshotDoc("r1", "p1", 0, "RED_FLAG", List.of("stroke_signs"), 3, null, NOW);
        RiskSnapshotDoc high = new RiskSnapshotDoc("r2", "p1", 8, "HIGH", List.of("pain_7_plus"), 3, null, NOW);

        assertEquals("Refer Immediately", DoctorAnalyticsCalculator.resolveRedFlagMessage(redFlag));
        assertNull(DoctorAnalyticsCalculator.resolveRedFlagMessage(high));
    }

    @Test
    void incrementsRulesVersionForcesFixedMessageAndBuildsAuditLog() {
        RulesDoc current = new RulesDoc(
            "rules-v3",
            3,
            new RuleThresholdsDoc(3, 6, 7),
            List.of(new RuleWeightDoc("low_fluid", "Low fluid", "Hydration", "low_fluid == true", 2)),
            List.of(new RedFlagDoc("stroke_signs", "Stroke signs", "Refer Immediately")),
            "doctor1",
            NOW.minus(1, ChronoUnit.DAYS)
        );

        UpdateRulesRequest req = new UpdateRulesRequest(
            List.of(new RuleWeightDoc("low_fluid", "Low fluid", "Hydration", "low_fluid == true", 3)),
            List.of(new RedFlagDoc("stroke_signs", "Stroke signs", "Custom overridden message")),
            null,
            "Pilot weight adjustment"
        );

        RulesDoc updated = DoctorAnalyticsCalculator.buildNextRulesVersion(current, req, "doctor1", NOW);
        assertEquals(4, updated.version());
        assertEquals("Refer Immediately", updated.redFlags().get(0).message());

        AuditLogDoc log = DoctorAnalyticsCalculator.buildRulesAuditLog(updated, "doctor1", req.changeNote(), NOW);
        assertEquals("UPDATE_RULES", log.action());
        assertEquals("rules:v4", log.entity());
        assertEquals("Pilot weight adjustment", log.summary());
    }
}
