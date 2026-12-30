package com.sicklesathi.common.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sicklesathi.common.model.RulesConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class MultiPathwayRulesTest {

    private RulesConfig rules;

    @BeforeEach
    void setUp() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        Path rulesPath = Path.of("../docs/rules.json");
        if (!Files.exists(rulesPath)) {
            rulesPath = Path.of("src/main/resources/rules.json");
        }
        rules = mapper.readValue(Files.readAllBytes(rulesPath), RulesConfig.class);
    }

    @Test
    void smsPayloadIsUnder160CharsAndContainsNoPii() {
        String sms = SmsPayloadBuilder.build(
                "SS1",
                "SS-MLG-001",
                "FAC-AMR-CHK",
                "RED",
                List.of("FEV", "PAIN", "CHEST", "STROKE", "PALLOR", "UNDER2", "EXTRA"),
                Instant.parse("2026-12-29T10:15:00Z")
        );
        assertTrue(sms.length() <= 160, "SMS exceeds 160 chars: " + sms.length());
        assertTrue(sms.startsWith("SS1|SS-MLG-001|FAC-AMR-CHK|RED|"));
        assertFalse(sms.toLowerCase().contains("ramesh"));
        assertFalse(sms.toLowerCase().contains("kavita"));
    }

    @Test
    void rulesJsonContainsOnlySickleCellPathwayAndOperationalDefaults() {
        assertEquals("3.0.0", rules.getVersion());
        assertEquals("pending clinical review", rules.getReviewStatus());
        assertEquals(5, rules.getMissionListSize());
        assertEquals("SS1", rules.getSmsFormatVersion());
        assertFalse(rules.getRedFlags().isEmpty());
        assertTrue(rules.getRedFlags().stream().allMatch(rf -> "sickle_cell".equals(rf.getPathway())),
                "Expected only sickle_cell red flag pathway");
    }
}
