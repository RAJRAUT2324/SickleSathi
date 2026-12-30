package com.sicklesathi.platform;

import com.sicklesathi.common.service.NameNormalizer;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PlatformV3ServicesTest {

    @Test
    void voiceExtractorHandlesEnglishMarathiAndHindi() {
        VoiceExtractService svc = new VoiceExtractService();

        var en = svc.extract("Fever for 3 days, severe pain, low fluid intake, missed dose", "en");
        assertTrue(en.symptoms().contains("fever"));
        assertTrue(en.symptoms().contains("pain"));
        assertTrue(en.lowFluid());
        assertTrue(en.missedDose());
        assertEquals(3, en.feverDays());

        var mr = svc.extract("ताप 2 दिवस आणि सांधे दुखत आहेत, पाणी कमी पितो", "mr");
        assertTrue(mr.symptoms().contains("fever"));
        assertTrue(mr.lowFluid());
        assertEquals(2, mr.feverDays());

        var hi = svc.extract("बुखार 4 दिन, गंभीर दर्द और सांस फूल रही है", "hi");
        assertTrue(hi.symptoms().contains("fever"));
        assertTrue(hi.breathlessness());
        assertEquals(4, hi.feverDays());
    }

    @Test
    void nameNormalizerMatchesDevanagariAndLatin() {
        double sim = NameNormalizer.similarity("कविता मेश्राम", "Kavita Meshram");
        assertTrue(sim >= 0.70, "Expected Devanagari-Latin match >= 0.70, got " + sim);
        assertEquals(NameNormalizer.phoneticKey("Kavita Meshram"), NameNormalizer.phoneticKey("कविता मेश्राम"));
    }

    @Test
    void haversineDistanceOrdersCloserFacilityFirst() {
        double dClose = GeoDistance.haversineKm(20.7453, 78.6022, 20.7521, 78.6105);
        double dFar = GeoDistance.haversineKm(20.7453, 78.6022, 21.4106, 77.3185);
        assertTrue(dClose < 5.0);
        assertTrue(dFar > 100.0);
    }
}
