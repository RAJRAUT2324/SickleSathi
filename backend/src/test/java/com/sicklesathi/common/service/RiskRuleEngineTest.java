package com.sicklesathi.common.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RiskSnapshot;
import com.sicklesathi.common.model.RulesConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RiskRuleEngineTest {

    private RiskRuleEngine engine;
    private RulesConfig rules;
    private LocalDate today;

    @BeforeEach
    void setUp() throws Exception {
        engine = new RiskRuleEngine();
        today = LocalDate.of(2026, 12, 28);
        ObjectMapper mapper = new ObjectMapper();
        Path rulesPath = Path.of("../docs/rules.json");
        if (!Files.exists(rulesPath)) {
            rulesPath = Path.of("src/main/resources/rules.json");
        }
        rules = mapper.readValue(Files.readAllBytes(rulesPath), RulesConfig.class);
    }

    private Patient basePatient(int age) {
        Patient p = new Patient();
        p.setId("pat-1");
        p.setAge(age);
        p.setPriorCrises12m(0);
        p.setLastVisitDate(today.minusDays(5));
        return p;
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "chest_pain_or_breathlessness",
            "severe_abdominal_pain_distension",
            "pain_with_severe_pallor",
            "joint_swelling_or_redness",
            "severe_headache_or_limb_weakness",
            "stroke_signs",
            "any_fever_or_infection",
            "severe_illness_child_under_2"
    })
    void eachRedFlagOverridesScoringAndReturnsReferImmediately(String redFlagCode) {
        Patient patient = basePatient(20);
        PatientEvent ev = new PatientEvent();
        ev.setPatientId(patient.getId());
        ev.setType(PatientEvent.TYPE_PAIN);
        ev.setEventDate(today);
        ev.setSeverity(2);
        ev.setRedFlagCodes(List.of(redFlagCode));

        RiskSnapshot snap = engine.evaluate(patient, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertEquals("Refer Immediately", snap.getRedFlagMessage());
        assertFalse(snap.getRedFlagReasons().isEmpty());
        assertEquals(0, snap.getScore());
    }

    @Test
    void feverEventTriggersRedFlagFirst() {
        Patient patient = basePatient(25);
        PatientEvent ev = new PatientEvent();
        ev.setPatientId(patient.getId());
        ev.setType(PatientEvent.TYPE_FEVER);
        ev.setEventDate(today.minusDays(1));
        ev.setFeverDays(3);
        ev.setMaxTempC(39.0);

        RiskSnapshot snap = engine.evaluate(patient, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertEquals("Refer Immediately", snap.getRedFlagMessage());
    }

    @Test
    void feverWeightScoringAppliesWhenRedFlagIsDisabledByDoctor() {
        // Verify exact weight points (fever>=1 +3, >=3 +1 more = +4)
        RulesConfig custom = new RulesConfig();
        custom.setVersion(rules.getVersion());
        custom.setWeights(rules.getWeights());
        custom.setThresholds(rules.getThresholds());
        custom.setLookbackDays(rules.getLookbackDays());
        custom.setExtremeTempHighC(rules.getExtremeTempHighC());
        custom.setExtremeTempLowC(rules.getExtremeTempLowC());
        custom.setRedFlags(List.of()); // disable red flags to verify additive points

        Patient patient = basePatient(25);
        PatientEvent ev = new PatientEvent();
        ev.setPatientId(patient.getId());
        ev.setType(PatientEvent.TYPE_FEVER);
        ev.setEventDate(today.minusDays(1));
        ev.setFeverDays(3);

        RiskSnapshot snap = engine.evaluate(patient, List.of(ev), custom, today);
        assertEquals(4, snap.getScore());
        assertEquals(RiskSnapshot.Level.MODERATE, snap.getLevel());
    }

    @Test
    void lowScoreBand_0to3() {
        Patient patient = basePatient(22);
        PatientEvent pain = new PatientEvent();
        pain.setType(PatientEvent.TYPE_PAIN);
        pain.setEventDate(today.minusDays(2));
        pain.setSeverity(2); // +1

        patient.setLastVisitDate(today.minusDays(40)); // +1 (>30 days)

        RiskSnapshot snap = engine.evaluate(patient, List.of(pain), rules, today);
        assertEquals(2, snap.getScore());
        assertEquals(RiskSnapshot.Level.LOW, snap.getLevel());
        assertEquals(2, snap.getFiredRules().size());
    }

    @Test
    void moderateScoreBand_4to6() {
        Patient patient = basePatient(22);
        patient.setPriorCrises12m(2); // +2

        PatientEvent pain = new PatientEvent();
        pain.setType(PatientEvent.TYPE_PAIN);
        pain.setEventDate(today.minusDays(1));
        pain.setSeverity(5); // +2

        PatientEvent fluid = new PatientEvent();
        fluid.setType(PatientEvent.TYPE_LOW_FLUID);
        fluid.setEventDate(today.minusDays(1)); // +2

        RiskSnapshot snap = engine.evaluate(patient, List.of(pain, fluid), rules, today);
        assertEquals(6, snap.getScore());
        assertEquals(RiskSnapshot.Level.MODERATE, snap.getLevel());
    }

    @Test
    void highScoreBand_7plus() {
        Patient patient = basePatient(22);
        patient.setPriorCrises12m(3); // +2
        patient.setLastVisitDate(today.minusDays(70)); // +2 (>60 days)

        PatientEvent pain = new PatientEvent();
        pain.setType(PatientEvent.TYPE_PAIN);
        pain.setEventDate(today.minusDays(1));
        pain.setSeverity(8); // +3

        PatientEvent pallor = new PatientEvent();
        pallor.setType(PatientEvent.TYPE_PALLOR);
        pallor.setEventDate(today.minusDays(1));
        pallor.setSeverity(3); // +2 (mild pallor, not severe pallor red flag)

        RiskSnapshot snap = engine.evaluate(patient, List.of(pain, pallor), rules, today);
        assertEquals(9, snap.getScore());
        assertEquals(RiskSnapshot.Level.HIGH, snap.getLevel());
    }

    @Test
    void backdatedEventChangesRiskRecomputationCorrectly() {
        Patient patient = basePatient(22);
        List<PatientEvent> events = new ArrayList<>();

        // Initially LOW (score 0)
        RiskSnapshot initial = engine.evaluate(patient, events, rules, today);
        assertEquals(RiskSnapshot.Level.LOW, initial.getLevel());

        // Add backdated event INSIDE 14-day lookback window (5 days ago)
        PatientEvent insideWindow = new PatientEvent();
        insideWindow.setType(PatientEvent.TYPE_PAIN);
        insideWindow.setEventDate(today.minusDays(5));
        insideWindow.setSeverity(7); // +3
        events.add(insideWindow);

        PatientEvent fluid = new PatientEvent();
        fluid.setType(PatientEvent.TYPE_LOW_FLUID);
        fluid.setEventDate(today.minusDays(4)); // +2
        events.add(fluid);

        RiskSnapshot afterRecentBackdate = engine.evaluate(patient, events, rules, today);
        assertEquals(5, afterRecentBackdate.getScore());
        assertEquals(RiskSnapshot.Level.MODERATE, afterRecentBackdate.getLevel());

        // Add backdated event OUTSIDE 14-day lookback window (20 days ago) — must NOT inflate score
        PatientEvent oldPain = new PatientEvent();
        oldPain.setType(PatientEvent.TYPE_PALLOR);
        oldPain.setEventDate(today.minusDays(20));
        events.add(oldPain);

        RiskSnapshot afterOldBackdate = engine.evaluate(patient, events, rules, today);
        assertEquals(5, afterOldBackdate.getScore());
        assertEquals(RiskSnapshot.Level.MODERATE, afterOldBackdate.getLevel());
    }

    @Test
    void painWithSeverePallorTriggersRedFlag() {
        Patient patient = basePatient(19);
        PatientEvent pain = new PatientEvent();
        pain.setType(PatientEvent.TYPE_PAIN);
        pain.setEventDate(today);
        pain.setSeverity(5);

        PatientEvent pallor = new PatientEvent();
        pallor.setType(PatientEvent.TYPE_PALLOR);
        pallor.setEventDate(today);
        pallor.setSeverePallor(true);

        RiskSnapshot snap = engine.evaluate(patient, List.of(pain, pallor), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
    }

    @Test
    void severeIllnessInChildUnder2TriggersRedFlag() {
        Patient child = basePatient(1);
        PatientEvent severePain = new PatientEvent();
        severePain.setType(PatientEvent.TYPE_PAIN);
        severePain.setEventDate(today);
        severePain.setSeverity(7);

        RiskSnapshot snap = engine.evaluate(child, List.of(severePain), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertTrue(snap.getRedFlagReasons().stream().anyMatch(r -> r.toLowerCase().contains("under 2")));
    }
}
