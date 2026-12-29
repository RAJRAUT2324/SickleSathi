package com.sicklesathi.platform;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RulesConfig;
import com.sicklesathi.common.service.NameNormalizer;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class PlatformV3ServicesTest {

    @Test
    void voiceExtractorHandlesEnglishMarathiAndHindi() {
        VoiceExtractService svc = new VoiceExtractService();

        var en = svc.extract("Fever for 3 days, severe pain, low fluid intake, BP 148/94", "en");
        assertTrue(en.symptoms().contains("fever"));
        assertTrue(en.symptoms().contains("pain"));
        assertTrue(en.lowFluid());
        assertEquals(3, en.feverDays());
        assertEquals(148, en.bpSystolic());
        assertEquals(94, en.bpDiastolic());

        var mr = svc.extract("ताप 2 दिवस आणि सांधे दुखत आहेत, पाणी कमी पितो", "mr");
        assertTrue(mr.symptoms().contains("fever"));
        assertTrue(mr.lowFluid());
        assertEquals(2, mr.feverDays());

        var hi = svc.extract("बुखार 4 दिन, गंभीर दर्द और सांप काटा", "hi");
        assertTrue(hi.symptoms().contains("fever"));
        assertTrue(hi.snakebite());
        assertEquals(4, hi.feverDays());
    }

    @Test
    void nameNormalizerMatchesDevanagariAndLatin() {
        double sim = NameNormalizer.similarity("कविता मेश्राम", "Kavita Meshram");
        assertTrue(sim >= 0.70, "Expected Devanagari-Latin match >= 0.70, got " + sim);
        assertEquals(NameNormalizer.phoneticKey("Kavita Meshram"), NameNormalizer.phoneticKey("कविता मेश्राम"));
    }

    @Test
    void outbreakDetectorGroupsNearbyRecentFeverCases() {
        OutbreakDetectionService svc = new OutbreakDetectionService();
        RulesConfig rules = new RulesConfig();

        Patient p1 = new Patient(); p1.setId("p1"); p1.setVillage("Chikhaldara"); p1.setDistrict("Amravati");
        Patient p2 = new Patient(); p2.setId("p2"); p2.setVillage("Chikhaldara"); p2.setDistrict("Amravati");
        Patient p3 = new Patient(); p3.setId("p3"); p3.setVillage("Chikhaldara"); p3.setDistrict("Amravati");
        Patient pFar = new Patient(); pFar.setId("pf"); pFar.setVillage("Wardha"); pFar.setDistrict("Wardha");

        Instant recent = Instant.now().minus(6, ChronoUnit.HOURS);
        PatientEvent e1 = new PatientEvent(); e1.setPatientId("p1"); e1.setType("FEVER_CASE"); e1.setEnteredAt(recent);
        PatientEvent e2 = new PatientEvent(); e2.setPatientId("p2"); e2.setType("FEVER_CASE"); e2.setEnteredAt(recent);
        PatientEvent e3 = new PatientEvent(); e3.setPatientId("p3"); e3.setType("FEVER_CASE"); e3.setEnteredAt(recent);
        PatientEvent eFar = new PatientEvent(); eFar.setPatientId("pf"); eFar.setType("FEVER_CASE"); eFar.setEnteredAt(recent);

        var clusters = svc.detectClusters(List.of(e1, e2, e3, eFar), Map.of("p1", p1, "p2", p2, "p3", p3, "pf", pFar), rules);
        assertEquals(1, clusters.size());
        assertEquals("Amravati", clusters.get(0).district());
        assertEquals(3, clusters.get(0).caseCount());
        assertTrue(clusters.get(0).disclaimer().toLowerCase().contains("not a confirmed outbreak"));

        // Verify Chikhaldara + Semadoh (~10.3 km) clusters when radiusKm >= 11 km
        Patient pNear = new Patient(); pNear.setId("pn"); pNear.setVillage("Semadoh"); pNear.setDistrict("Amravati");
        PatientEvent eNear = new PatientEvent(); eNear.setPatientId("pn"); eNear.setType("FEVER_CASE"); eNear.setEnteredAt(recent);
        rules.getOutbreakThreshold().setRadiusKm(11.0);
        var nearby = svc.detectClusters(List.of(e1, e2, eNear), Map.of("p1", p1, "p2", p2, "pn", pNear), rules);
        assertEquals(1, nearby.size());
        assertEquals(3, nearby.get(0).caseCount());
    }

    @Test
    void haversineDistanceOrdersCloserFacilityFirst() {
        double dClose = OutbreakDetectionService.haversineKm(20.7453, 78.6022, 20.7521, 78.6105);
        double dFar = OutbreakDetectionService.haversineKm(20.7453, 78.6022, 21.4106, 77.3185);
        assertTrue(dClose < 5.0);
        assertTrue(dFar > 100.0);
    }
}
