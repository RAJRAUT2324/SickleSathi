package com.sicklesathi.common.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RiskSnapshot;
import com.sicklesathi.common.model.RulesConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class MultiPathwayRulesTest {

    private RiskRuleEngine engine;
    private RulesConfig rules;
    private LocalDate today;

    @BeforeEach
    void setUp() throws Exception {
        engine = new RiskRuleEngine();
        today = LocalDate.of(2026, 12, 29);
        ObjectMapper mapper = new ObjectMapper();
        Path rulesPath = Path.of("../docs/rules.json");
        if (!Files.exists(rulesPath)) {
            rulesPath = Path.of("src/main/resources/rules.json");
        }
        rules = mapper.readValue(Files.readAllBytes(rulesPath), RulesConfig.class);
    }

    @Test
    void muacClassificationFollowsWhoThresholds() {
        assertEquals("SAM", RiskRuleEngine.classifyMuac(11.0, rules));
        assertEquals("SAM", RiskRuleEngine.classifyMuac(11.49, rules));
        assertEquals("MAM", RiskRuleEngine.classifyMuac(11.5, rules));
        assertEquals("MAM", RiskRuleEngine.classifyMuac(12.4, rules));
        assertEquals("NORMAL", RiskRuleEngine.classifyMuac(12.5, rules));
        assertEquals("NORMAL", RiskRuleEngine.classifyMuac(14.2, rules));
    }

    @Test
    void pregnancyHighBpTriggersRedFlag() {
        Patient p = new Patient();
        p.setId("preg-1");
        p.setAge(25);
        p.setPregnant(true);
        p.setTrimester(3);
        p.setLastVisitDate(today.minusDays(2));

        PatientEvent anc = new PatientEvent();
        anc.setType(PatientEvent.TYPE_ANC_VISIT);
        anc.setEventDate(today);
        anc.setDetails(Map.of("bpSystolic", 146, "bpDiastolic", 92));

        RiskSnapshot snap = engine.evaluate(p, List.of(anc), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertEquals("Refer Immediately", snap.getRedFlagMessage());
        assertTrue(snap.getRedFlagReasons().stream().anyMatch(r -> r.contains("140/90")));
    }

    @Test
    void pregnancyDangerSignsTriggerRedFlag() {
        Patient p = new Patient();
        p.setId("preg-2");
        p.setAge(24);
        p.setPregnant(true);
        p.setLastVisitDate(today.minusDays(2));

        PatientEvent ev = new PatientEvent();
        ev.setType(PatientEvent.TYPE_ANC_VISIT);
        ev.setEventDate(today);
        ev.setDetails(Map.of("heavyBleeding", true));

        RiskSnapshot snap = engine.evaluate(p, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
    }

    @Test
    void samChildWithFeverTriggersRedFlag() {
        Patient child = new Patient();
        child.setId("ch-1");
        child.setAge(3);
        child.setMuacCm(11.1);
        child.setLastVisitDate(today.minusDays(2));

        PatientEvent ev = new PatientEvent();
        ev.setType(PatientEvent.TYPE_FEVER_CASE);
        ev.setEventDate(today);
        ev.setFeverDays(2);
        ev.setDetails(Map.of("muacCm", 11.1));

        RiskSnapshot snap = engine.evaluate(child, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertEquals("Refer Immediately", snap.getRedFlagMessage());
    }

    @Test
    void snakebiteAlwaysTriggersRedFlag() {
        Patient p = new Patient();
        p.setId("sn-1");
        p.setAge(30);
        p.setLastVisitDate(today.minusDays(10));

        PatientEvent ev = new PatientEvent();
        ev.setType(PatientEvent.TYPE_SNAKEBITE);
        ev.setEventDate(today);

        RiskSnapshot snap = engine.evaluate(p, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
        assertTrue(snap.getRedFlagReasons().stream().anyMatch(r -> r.toLowerCase().contains("snakebite")));
    }

    @Test
    void severeDehydrationTriggersRedFlag() {
        Patient p = new Patient();
        p.setId("dh-1");
        p.setAge(4);
        p.setLastVisitDate(today.minusDays(1));

        PatientEvent ev = new PatientEvent();
        ev.setType(PatientEvent.TYPE_HOME_CHECK);
        ev.setEventDate(today);
        ev.setDetails(Map.of("hydrationLevel", "SEVERE"));

        RiskSnapshot snap = engine.evaluate(p, List.of(ev), rules, today);
        assertEquals(RiskSnapshot.Level.RED_FLAG, snap.getLevel());
    }

    @Test
    void smsPayloadIsUnder160CharsAndContainsNoPii() {
        String sms = SmsPayloadBuilder.build(
                "SS1",
                "SS-MLG-001",
                "FAC-AMR-CHK",
                "RED",
                List.of("FEV", "SAM", "BP", "CHEST", "STROKE", "SNAKE", "EXTRA"),
                Instant.parse("2026-12-29T10:15:00Z")
        );
        assertTrue(sms.length() <= 160, "SMS exceeds 160 chars: " + sms.length());
        assertTrue(sms.startsWith("SS1|SS-MLG-001|FAC-AMR-CHK|RED|"));
        assertFalse(sms.toLowerCase().contains("ramesh"));
        assertFalse(sms.toLowerCase().contains("kavita"));
    }

    @Test
    void rulesJsonMarksPendingClinicalReviewAndOperationalDefaults() {
        assertEquals("pending clinical review", rules.getReviewStatus());
        assertEquals(5, rules.getMissionListSize());
        assertEquals("SS1", rules.getSmsFormatVersion());
        assertEquals(3, rules.getOutbreakThreshold().getMinCases());
        assertEquals(48, rules.getOutbreakThreshold().getWindowHours());
        assertEquals(10.0, rules.getOutbreakThreshold().getRadiusKm());
    }
}
