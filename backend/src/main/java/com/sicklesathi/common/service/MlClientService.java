package com.sicklesathi.common.service;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.RiskSnapshot;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class MlClientService {
    private static final Logger log = LoggerFactory.getLogger(MlClientService.class);

    private final RestClient restClient;

    public MlClientService(
            @Value("${sicklesathi.ml.base-url:http://localhost:8000}") String baseUrl,
            @Value("${sicklesathi.ml.timeout-ms:2000}") int timeoutMs
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    /**
     * Calls the experimental ML service as a read-only second opinion.
     * Silently returns null if the service is down, slow (>2s), or returns an error.
     * NEVER affects rule score, risk level, red flags, or tasks.
     */
    public RiskSnapshot.MlSecondOpinion predictSecondOpinion(Patient patient, RiskRuleEngine.ExtractedFeatures f) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("age", patient.getAge());
            payload.put("genotype", patient.getGenotype());
            payload.put("on_hydroxyurea", patient.isOnHydroxyurea() ? 1 : 0);
            payload.put("prior_crises_12m", f.priorCrises12m());
            payload.put("fever_days", f.feverDays());
            payload.put("pain_score_0_10", f.painScore());
            payload.put("low_fluid_intake", f.lowFluid() ? 1 : 0);
            payload.put("recent_infection", f.recentInfection() ? 1 : 0);
            payload.put("breathlessness", f.breathlessness() ? 1 : 0);
            payload.put("pale_or_yellow_eyes", f.pallorOrYellowEyes() ? 1 : 0);
            payload.put("missed_hu_doses_14d", f.missedDoses14d());
            payload.put("days_since_last_visit", Math.min(f.daysSinceVisit(), 365));
            payload.put("max_temp_c", f.maxTempC());

            RiskSnapshot.MlSecondOpinion response = restClient.post()
                    .uri("/predict")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(RiskSnapshot.MlSecondOpinion.class);

            if (response != null) {
                response.setDisclaimer("Experimental model trained on synthetic data. Not clinically validated. Does not affect the risk level or red flags.");
            }
            return response;
        } catch (Exception ex) {
            log.debug("ML second opinion unavailable (skipping silently): {}", ex.getMessage());
            return null;
        }
    }
}
