package com.sicklesathi.doctor;

import static org.junit.jupiter.api.Assertions.*;

import com.sicklesathi.common.model.*;
import com.sicklesathi.doctor.dto.DoctorDtos.*;
import com.sicklesathi.doctor.service.DoctorAnalyticsCalculator;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class DoctorAnalyticsCalculatorTest {

    private static final Instant NOW = Instant.parse("2026-12-28T00:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 28);

    private Patient makePatient(String id, String village, String district) {
        Patient p = new Patient();
        p.setId(id);
        p.setSyntheticId("SYN-" + id);
        p.setName("Patient " + id);
        p.setVillage(village);
        p.setDistrict(district);
        return p;
    }

    private RiskSnapshot makeRisk(String patientId, int score, RiskSnapshot.Level level) {
        RiskSnapshot r = new RiskSnapshot();
        r.setPatientId(patientId);
        r.setScore(score);
        r.setLevel(level);
        r.setComputedAt(NOW);
        return r;
    }

    @Test
    void computesRiskByVillageCounts() {
        List<Patient> patients = List.of(
            makePatient("p1", "Wardha", "Wardha"),
            makePatient("p2", "Wardha", "Wardha"),
            makePatient("p3", "Gadchiroli", "Gadchiroli")
        );
        Map<String, RiskSnapshot> risks = Map.of(
            "p1", makeRisk("p1", 8, RiskSnapshot.Level.HIGH),
            "p2", makeRisk("p2", 2, RiskSnapshot.Level.LOW),
            "p3", makeRisk("p3", 0, RiskSnapshot.Level.RED_FLAG)
        );

        List<VillageRiskBucketDto> buckets = DoctorAnalyticsCalculator.computeRiskByVillage(patients, risks);
        assertEquals(2, buckets.size());

        VillageRiskBucketDto gadchiroli = buckets.get(0);
        assertEquals("Gadchiroli", gadchiroli.village());
        assertEquals(1, gadchiroli.RED_FLAG());

        VillageRiskBucketDto wardha = buckets.get(1);
        assertEquals("Wardha", wardha.village());
        assertEquals(1, wardha.LOW());
        assertEquals(1, wardha.HIGH());
    }

    @Test
    void computesOverdueByWeekAcrossTwelveWeeksExcludingDone() {
        TaskItem t1 = new TaskItem();
        t1.setPatientId("p1"); t1.setDueDate(TODAY.minusDays(2)); t1.setStatus(TaskItem.Status.OPEN);
        TaskItem t2 = new TaskItem();
        t2.setPatientId("p1"); t2.setDueDate(TODAY.minusDays(3)); t2.setStatus(TaskItem.Status.ESCALATED);
        TaskItem t3 = new TaskItem();
        t3.setPatientId("p1"); t3.setDueDate(TODAY.minusDays(4)); t3.setStatus(TaskItem.Status.DONE);
        TaskItem t4 = new TaskItem();
        t4.setPatientId("p2"); t4.setDueDate(TODAY.minusDays(10)); t4.setStatus(TaskItem.Status.OPEN);

        List<WeeklyOverduePointDto> series =
            DoctorAnalyticsCalculator.computeOverdueByWeek(List.of(t1, t2, t3, t4), Set.of("p1"), NOW);

        assertEquals(12, series.size());
        WeeklyOverduePointDto latestWeek = series.get(11);
        assertEquals(2, latestWeek.overdueCount());
        assertEquals(1, latestWeek.escalatedCount());
    }

    @Test
    void computesReferralStatsAndCompletionRate() {
        Referral r1 = new Referral(); r1.setPatientId("p1"); r1.setStatus(Referral.Status.DISCHARGED);
        Referral r2 = new Referral(); r2.setPatientId("p1"); r2.setStatus(Referral.Status.REFERRED); r2.setEscalated(true);
        Referral r3 = new Referral(); r3.setPatientId("p1"); r3.setStatus(Referral.Status.REACHED);
        Referral r4 = new Referral(); r4.setPatientId("p1"); r4.setStatus(Referral.Status.DISCHARGED);
        Referral r5 = new Referral(); r5.setPatientId("p9"); r5.setStatus(Referral.Status.REFERRED); r5.setEscalated(true);

        ReferralStatsDto stats = DoctorAnalyticsCalculator.computeReferralStats(List.of(r1, r2, r3, r4, r5), Set.of("p1"));
        assertEquals(4, stats.total());
        assertEquals(2, stats.DISCHARGED());
        assertEquals(1, stats.REFERRED());
        assertEquals(1, stats.REACHED());
        assertEquals(1, stats.escalated());
        assertEquals(50, stats.completionRate());
    }

    @Test
    void computesMissedDoseReasonSplit() {
        PatientEvent e1 = new PatientEvent(); e1.setPatientId("p1"); e1.setType("missed_dose"); e1.setMissedDoseReason("stockout");
        PatientEvent e2 = new PatientEvent(); e2.setPatientId("p1"); e2.setType("missed_dose"); e2.setMissedDoseReason("stockout");
        PatientEvent e3 = new PatientEvent(); e3.setPatientId("p1"); e3.setType("missed_dose"); e3.setMissedDoseReason("stockout");
        PatientEvent e4 = new PatientEvent(); e4.setPatientId("p1"); e4.setType("missed_dose"); e4.setMissedDoseReason("forgot");
        PatientEvent e5 = new PatientEvent(); e5.setPatientId("p1"); e5.setType("fever");

        List<MissedDoseReasonStatDto> stats =
            DoctorAnalyticsCalculator.computeMissedDoseReasons(List.of(e1, e2, e3, e4, e5), Set.of("p1"));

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
        assertTrue(DoctorAnalyticsCalculator.isGeneticConsentPurpose("GENETIC_RESULTS"));
        assertTrue(DoctorAnalyticsCalculator.isGeneticConsentPurpose("care_continuity_genetic_display"));

        RiskSnapshot redFlag = makeRisk("p1", 0, RiskSnapshot.Level.RED_FLAG);
        RiskSnapshot high = makeRisk("p1", 8, RiskSnapshot.Level.HIGH);
        assertEquals("Refer Immediately", DoctorAnalyticsCalculator.resolveRedFlagMessage(redFlag));
        assertNull(DoctorAnalyticsCalculator.resolveRedFlagMessage(high));
    }

    @Test
    void incrementsRulesVersionPreservesMetadataAndForcesFixedMessage() {
        RulesConfig current = new RulesConfig();
        current.setVersion("1.0.0");
        RulesConfig.WeightRule w = new RulesConfig.WeightRule();
        w.setId("low_fluid"); w.setLabel("Low fluid"); w.setField("lowFluid"); w.setOperator("=="); w.setValue(true); w.setPoints(2); w.setCategory("hydration");
        current.setWeights(List.of(w));
        RulesConfig.RedFlagRule rf = new RulesConfig.RedFlagRule();
        rf.setId("stroke_signs"); rf.setLabel("Stroke signs"); rf.setMessage("Refer Immediately"); rf.setEnabled(true);
        current.setRedFlags(List.of(rf));

        UpdateRulesRequest req = new UpdateRulesRequest(
            List.of(new RuleWeightDto("low_fluid", "Low fluid", "hydration", "lowFluid ==", 4)),
            List.of(new RedFlagDto("stroke_signs", "Stroke signs", "Overridden custom message")),
            null,
            "Pilot weight adjustment"
        );

        RulesConfig updated = DoctorAnalyticsCalculator.applyRulesUpdate(current, req, "doctor1", NOW);
        assertEquals("2", updated.getVersion());
        assertEquals(4, updated.getWeights().get(0).getPoints());
        assertEquals("lowFluid", updated.getWeights().get(0).getField());
        assertEquals("Refer Immediately", updated.getRedFlags().get(0).getMessage());

        AuditLog log = DoctorAnalyticsCalculator.buildRulesAuditLog(updated, "doctor1", req.changeNote(), NOW);
        assertEquals("UPDATE_RULES", log.getAction());
        assertEquals("rules:v2", log.getEntity());
        assertEquals("Pilot weight adjustment", log.getDetails());
    }
}
