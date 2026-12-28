package com.sicklesathi.common.service;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class CounselingServiceTest {
    private final CounselingService service = new CounselingService();

    @Test
    void carrierByCarrier() {
        Map<String, Double> res = service.calculateProbabilities("CARRIER", "CARRIER");
        assertEquals(25.0, res.get("disease"));
        assertEquals(50.0, res.get("carrier"));
        assertEquals(25.0, res.get("normal"));
    }

    @Test
    void diseaseByCarrier() {
        Map<String, Double> res = service.calculateProbabilities("DISEASE", "CARRIER");
        assertEquals(50.0, res.get("disease"));
        assertEquals(50.0, res.get("carrier"));
        assertEquals(0.0, res.get("normal"));
    }

    @Test
    void diseaseByDisease() {
        Map<String, Double> res = service.calculateProbabilities("DISEASE", "DISEASE");
        assertEquals(100.0, res.get("disease"));
        assertEquals(0.0, res.get("carrier"));
        assertEquals(0.0, res.get("normal"));
    }

    @Test
    void diseaseByNormal() {
        Map<String, Double> res = service.calculateProbabilities("DISEASE", "NORMAL");
        assertEquals(0.0, res.get("disease"));
        assertEquals(100.0, res.get("carrier"));
        assertEquals(0.0, res.get("normal"));
    }

    @Test
    void carrierByNormal() {
        Map<String, Double> res = service.calculateProbabilities("CARRIER", "NORMAL");
        assertEquals(0.0, res.get("disease"));
        assertEquals(50.0, res.get("carrier"));
        assertEquals(50.0, res.get("normal"));
    }

    @Test
    void orderIndependentAndAliasAware() {
        Map<String, Double> res = service.calculateProbabilities("AS", "SS");
        assertEquals(50.0, res.get("disease"));
        assertEquals(50.0, res.get("carrier"));
        assertEquals(0.0, res.get("normal"));
    }

    @Test
    void invalidStatusThrows() {
        assertThrows(IllegalArgumentException.class, () -> service.calculateProbabilities("UNKNOWN", "CARRIER"));
    }
}
