package com.sicklesathi.common.service;

import com.sicklesathi.common.model.AgentMessage;
import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RiskSnapshot;
import com.sicklesathi.common.model.RulesConfig;
import com.sicklesathi.common.model.TaskItem;
import com.sicklesathi.common.repository.AgentMessageRepository;
import com.sicklesathi.common.repository.RiskSnapshotRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.*;

@Service
public class RagClientService {
    private static final Logger log = LoggerFactory.getLogger(RagClientService.class);

    private final RestClient restClient;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final AgentMessageRepository agentMessageRepository;

    public RagClientService(
            @Value("${sicklesathi.ml.base-url:http://localhost:8000}") String baseUrl,
            @Value("${sicklesathi.ml.rag-timeout-ms:6000}") int timeoutMs,
            RiskSnapshotRepository riskSnapshotRepository,
            AgentMessageRepository agentMessageRepository
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.agentMessageRepository = agentMessageRepository;
    }

    /**
     * Generates or returns cached RAG explanation for a risk snapshot.
     * NEVER sends patient names, IDs, or village/district to the LLM service.
     * Falls back cleanly to a deterministic template-based explanation if ML/RAG/LLM is unavailable.
     */
    public RiskSnapshot.RagExplanation getOrComputeExplanation(
            Patient patient,
            RiskSnapshot snapshot,
            RulesConfig rules,
            String language
    ) {
        return getOrComputeExplanation(patient, snapshot, rules, language, null);
    }

    public RiskSnapshot.RagExplanation getOrComputeExplanation(
            Patient patient,
            RiskSnapshot snapshot,
            RulesConfig rules,
            String language,
            WeatherService.WeatherContextDto weather
    ) {
        return getOrComputeExplanation(patient, snapshot, rules, language, weather, List.of());
    }

    public RiskSnapshot.RagExplanation getOrComputeExplanation(
            Patient patient,
            RiskSnapshot snapshot,
            RulesConfig rules,
            String language,
            WeatherService.WeatherContextDto weather,
            List<PatientEvent> recentEvents
    ) {
        String lang = normalizeLang(language);
        boolean levelMatches = snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG
                ? (snapshot.getExplanation() != null && snapshot.getExplanation().getHeadline() != null
                && (snapshot.getExplanation().getHeadline().contains("Refer")
                || snapshot.getExplanation().getHeadline().contains("तात्काळ")
                || snapshot.getExplanation().getHeadline().contains("तुरंत")))
                : (snapshot.getExplanation() != null && snapshot.getExplanation().getHeadline() != null
                && !snapshot.getExplanation().getHeadline().contains("Refer Immediately"));
        // Recompute when explanation is missing, language changed, or snapshot recomputed/changed
        if (snapshot.getExplanation() != null
                && levelMatches
                && lang.equalsIgnoreCase(snapshot.getExplanation().getLanguage())
                && snapshot.getExplanation().getHeadline() != null
                && snapshot.getExplanation().getCombinedReasoning() != null
                && snapshot.getExplanation().getGeneratedAt() != null
                && (snapshot.getComputedAt() == null || !snapshot.getExplanation().getGeneratedAt().isBefore(snapshot.getComputedAt()))) {
            return snapshot.getExplanation();
        }

        // Check most recent cached ML opinion in MongoDB if current snapshot lacks one
        RiskSnapshot.MlSecondOpinion liveOrCachedMl = snapshot.getMlSecondOpinion();
        boolean mlIsCached = false;
        Instant lastMlCachedAt = liveOrCachedMl != null ? snapshot.getComputedAt() : null;
        if (liveOrCachedMl == null && patient.getId() != null) {
            Optional<RiskSnapshot> cachedSnap = riskSnapshotRepository.findByPatientIdOrderByComputedAtDesc(patient.getId()).stream()
                    .filter(s -> s.getMlSecondOpinion() != null)
                    .findFirst();
            if (cachedSnap.isPresent()) {
                liveOrCachedMl = cachedSnap.get().getMlSecondOpinion();
                lastMlCachedAt = cachedSnap.get().getComputedAt();
                mlIsCached = true;
            }
        }

        List<Map<String, Object>> triggerFacts = buildDeidentifiedTriggerFacts(patient, recentEvents);
        RiskSnapshot.RagExplanation exp = callRagService(patient, snapshot, rules, lang, weather, liveOrCachedMl, mlIsCached, lastMlCachedAt, triggerFacts);
        if (exp == null) {
            exp = buildTemplateFallback(snapshot, rules, lang, liveOrCachedMl, mlIsCached, weather);
        }
        snapshot.setExplanation(exp);
        if (snapshot.getId() != null) {
            riskSnapshotRepository.save(snapshot);
        }
        return exp;
    }

    private List<Map<String, Object>> buildDeidentifiedTriggerFacts(Patient patient, List<PatientEvent> recentEvents) {
        List<Map<String, Object>> facts = new ArrayList<>();
        if (recentEvents == null || recentEvents.isEmpty()) return facts;
        java.time.format.DateTimeFormatter df = java.time.format.DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);
        int count = 0;
        for (PatientEvent e : recentEvents) {
            if (count >= 6) break;
            String type = e.getType() == null ? "" : e.getType().toLowerCase(Locale.ROOT);
            if ("visit".equals(type) || "referral".equals(type)) continue;
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("type", type);
            f.put("date", e.getEventDate() != null ? df.format(e.getEventDate()) : null);
            if (e.getFeverDays() != null && e.getFeverDays() > 0) f.put("feverDays", e.getFeverDays());
            if (e.getMaxTempC() != null) f.put("maxTempC", e.getMaxTempC());
            if (e.getSeverity() != null && e.getSeverity() > 0) f.put("severity", e.getSeverity());
            if (e.isYellowEyes()) f.put("yellowEyes", true);
            if (e.isSeverePallor()) f.put("severePallor", true);
            facts.add(f);
            count++;
        }
        return facts;
    }

    private RiskSnapshot.RagExplanation callRagService(
            Patient patient,
            RiskSnapshot snapshot,
            RulesConfig rules,
            String lang,
            WeatherService.WeatherContextDto weather,
            RiskSnapshot.MlSecondOpinion mlOpinion,
            boolean mlIsCached,
            Instant lastMlCachedAt,
            List<Map<String, Object>> triggerFacts
    ) {
        try {
            boolean isRedFlag = snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG;
            // Strictly de-identified structured payload: NO name, NO IDs, NO phone, NO village/district/address
            Map<String, Object> ruleEngine = new LinkedHashMap<>();
            ruleEngine.put("level", snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW");
            ruleEngine.put("points", snapshot.getScore());
            List<Map<String, Object>> firedRulesPayload = new ArrayList<>();
            if (snapshot.getFiredRules() != null) {
                for (RiskSnapshot.FiredRule r : snapshot.getFiredRules()) {
                    Map<String, Object> rm = new LinkedHashMap<>();
                    rm.put("rule_id", r.getRuleId());
                    rm.put("label", r.getLabel());
                    rm.put("points", r.getPoints());
                    rm.put("detail", r.getDetail());
                    firedRulesPayload.add(rm);
                }
            }
            ruleEngine.put("firedRules", firedRulesPayload);
            ruleEngine.put("redFlags", snapshot.getRedFlagReasons() != null ? snapshot.getRedFlagReasons() : List.of());
            ruleEngine.put("bypassedScoring", isRedFlag);

            Map<String, Object> mlPayload = new LinkedHashMap<>();
            mlPayload.put("available", mlOpinion != null);
            mlPayload.put("probability", mlOpinion != null ? mlOpinion.getProbability() : null);
            mlPayload.put("label", mlOpinion != null ? mlOpinion.getLabel() : null);
            mlPayload.put("topFactors", mlOpinion != null && mlOpinion.getTopFeatures() != null
                    ? mlOpinion.getTopFeatures().stream().limit(3).map(f -> f.getFeature() + " (" + f.getDirection() + ")").toList()
                    : List.of());
            mlPayload.put("modelVersion", "1.0.0-synthetic");
            mlPayload.put("lastCachedAt", lastMlCachedAt != null ? lastMlCachedAt.toString() : null);
            mlPayload.put("cached", mlIsCached);

            Map<String, Object> weatherPayload = new LinkedHashMap<>();
            if (weather != null && weather.available()) {
                weatherPayload.put("temperatureC", weather.temperatureC());
                weatherPayload.put("humidityPct", weather.humidityPct());
                weatherPayload.put("windKmh", weather.windSpeedKmh());
                weatherPayload.put("cachedAt", weather.fetchedAt() != null ? weather.fetchedAt().toString() : null);
                weatherPayload.put("flags", weather.flags() != null ? weather.flags() : List.of());
                weatherPayload.put("modifierNote", weather.modifierPoints() > 0
                        ? "+" + weather.modifierPoints() + " illustrative weather modifier. Clinical review required."
                        : "Within normal range. Illustrative weather modifier. Clinical review required.");
            } else {
                weatherPayload.put("modifierNote", "Weather offline or unavailable; rule-based result unchanged.");
            }

            long overdueVaccines = patient.getVaccinations() != null
                    ? patient.getVaccinations().stream().filter(v -> "OVERDUE".equalsIgnoreCase(v.getStatus())).count()
                    : 0;
            Map<String, Object> patientContext = new LinkedHashMap<>();
            patientContext.put("ageBand", ageBand(patient.getAge()));
            patientContext.put("sex", patient.getSex());
            patientContext.put("genotype", patient.getGenotype() != null ? patient.getGenotype() : "unknown");
            patientContext.put("priorCrises12m", patient.getPriorCrises12m());
            patientContext.put("hydroxyureaStatus", patient.isOnHydroxyurea() ? "on_hydroxyurea" : "not_on_hydroxyurea");
            patientContext.put("overdueVaccines", overdueVaccines);
            patientContext.put("recentEventSummary", snapshot.getSummaryReason() != null ? snapshot.getSummaryReason() : "");

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("age_band", ageBand(patient.getAge()));
            payload.put("sex", patient.getSex());
            payload.put("genotype", patient.getGenotype() != null ? patient.getGenotype() : "unknown");
            payload.put("is_pregnant", patient.isPregnant());
            payload.put("on_hydroxyurea", patient.isOnHydroxyurea());
            payload.put("score", snapshot.getScore());
            payload.put("level", snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW");
            payload.put("red_flag_reasons", snapshot.getRedFlagReasons() != null ? snapshot.getRedFlagReasons() : List.of());
            payload.put("fired_rules", firedRulesPayload);
            payload.put("ml_output", mlOpinion != null ? Map.of("probability", mlOpinion.getProbability(), "label", mlOpinion.getLabel()) : null);
            payload.put("weather_flags", weatherPayload);
            payload.put("ruleEngine", ruleEngine);
            payload.put("mlSecondOpinion", mlPayload);
            payload.put("weatherContext", weatherPayload);
            payload.put("patientContext", patientContext);
            payload.put("lang", lang);
            payload.put("language", lang);
            payload.put("trigger_facts", triggerFacts != null ? triggerFacts : List.of());

            @SuppressWarnings("unchecked")
            Map<String, Object> res = restClient.post()
                    .uri("/rag/explain")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            if (res == null || res.get("headline") == null) {
                return null;
            }

            RiskSnapshot.RagExplanation exp = new RiskSnapshot.RagExplanation();
            exp.setHeadline(String.valueOf(res.get("headline")));
            exp.setCombinedReasoning(res.get("combined_reasoning") != null
                    ? String.valueOf(res.get("combined_reasoning"))
                    : buildFallbackCombinedReasoning(snapshot, mlOpinion, mlIsCached, weather, lang));
            exp.setMlStatusPill(res.get("ml_status_pill") != null
                    ? String.valueOf(res.get("ml_status_pill"))
                    : computeMlStatusPill(mlOpinion, mlIsCached));
            exp.setWhyItMatters(res.get("why_it_matters") != null ? String.valueOf(res.get("why_it_matters")) : "");

            List<RiskSnapshot.Citation> citations = new ArrayList<>();
            Object citObj = res.get("citations");
            if (citObj instanceof List<?> rawList) {
                for (Object item : rawList) {
                    if (item instanceof Map<?, ?> cm) {
                        Integer page = null;
                        if (cm.get("page") instanceof Number n) page = n.intValue();
                        citations.add(new RiskSnapshot.Citation(
                                cm.get("chunkId") != null ? String.valueOf(cm.get("chunkId")) : "",
                                cm.get("source") != null ? String.valueOf(cm.get("source")) : "Clinical Guideline",
                                page,
                                cm.get("excerpt") != null ? String.valueOf(cm.get("excerpt")) : ""
                        ));
                    }
                }
            }
            exp.setCitations(citations);

            List<String> steps = new ArrayList<>();
            if (res.get("plain_steps") instanceof List<?> stepList) {
                for (Object s : stepList) {
                    if (s != null) steps.add(String.valueOf(s));
                }
            }
            exp.setPlainSteps(steps);
            exp.setComparison(buildComparisonText(snapshot, lang));
            exp.setArithmeticSteps(buildArithmeticSteps(snapshot, rules, lang));
            exp.setGrounded(Boolean.TRUE.equals(res.get("grounded")));
            exp.setNoGuidelineMatch(Boolean.TRUE.equals(res.get("no_guideline_match")));
            exp.setSourceMode(res.get("source_mode") != null ? String.valueOf(res.get("source_mode")) : "llm_rag");
            exp.setLanguage(lang);
            exp.setGeneratedAt(Instant.now());
            return exp;
        } catch (Exception ex) {
            log.debug("RAG explanation unavailable, using template fallback: {}", ex.getMessage());
            return null;
        }
    }

    public RiskSnapshot.RagExplanation buildTemplateFallback(RiskSnapshot snapshot, RulesConfig rules, String language) {
        return buildTemplateFallback(snapshot, rules, language, snapshot.getMlSecondOpinion(), false, null);
    }

    public RiskSnapshot.RagExplanation buildTemplateFallback(
            RiskSnapshot snapshot,
            RulesConfig rules,
            String language,
            RiskSnapshot.MlSecondOpinion mlOpinion,
            boolean mlIsCached,
            WeatherService.WeatherContextDto weather
    ) {
        String lang = normalizeLang(language);
        RiskSnapshot.Level level = snapshot.getLevel() != null ? snapshot.getLevel() : RiskSnapshot.Level.LOW;
        List<RiskSnapshot.FiredRule> fired = snapshot.getFiredRules() != null ? snapshot.getFiredRules() : List.of();
        List<String> rf = snapshot.getRedFlagReasons() != null ? snapshot.getRedFlagReasons() : List.of();

        RiskSnapshot.RagExplanation exp = new RiskSnapshot.RagExplanation();
        if (level == RiskSnapshot.Level.RED_FLAG) {
            String reason = rf.isEmpty() ? "warning sign detected" : String.join(", ", rf);
            exp.setHeadline(switch (lang) {
                case "mr" -> "तात्काळ संदर्भ द्या: " + reason + ".";
                case "hi" -> "तुरंत रेफर करें: " + reason + ".";
                default -> "Refer Immediately because a warning sign was recorded: " + reason + ".";
            });
            exp.setWhyItMatters(switch (lang) {
                case "mr" -> "ही धोक्याची लक्षणे गंभीर गुंतागुंतीची सूचना देऊ शकतात. त्वरित आरोग्य केंद्रात किंवा डॉक्टरांकडून तपासणी आवश्यक आहे. (मार्गदर्शक तत्त्वे सेवा तात्पुरती उपलब्ध नाही; नियम-आधारित सारांश दाखवला आहे.)";
                case "hi" -> "ये चेतावनी संकेत गंभीर समस्या का इशारा दे सकते हैं। तुरंत स्वास्थ्य केंद्र या डॉक्टर से जांच जरूरी है। (गाइडलाइन सेवा अभी उपलब्ध नहीं है; नियम-आधारित सारांश दिखाया गया है।)";
                default -> "These warning signs can point to a serious problem that needs urgent medical review at a health facility. (Guideline service is temporarily unavailable; showing rule-based summary.)";
            });
        } else if (fired.isEmpty()) {
            exp.setHeadline(switch (lang) {
                case "mr" -> "कमी जोखीम: मागील " + rules.getLookbackDays() + " दिवसांत कोणताही सक्रिय जोखीम घटक नाही.";
                case "hi" -> "कम जोखिम: पिछले " + rules.getLookbackDays() + " दिनों में कोई सक्रिय जोखिम संकेत नहीं मिला।";
                default -> "Low risk: no active risk signals were recorded in the last " + rules.getLookbackDays() + " days.";
            });
            exp.setWhyItMatters(switch (lang) {
                case "mr" -> "नियमित गृहभेटी, पाणी पिणे आणि वेळेवर तपासणी चालू ठेवा. कोणतेही नवे लक्षण दिसल्यास लगेच नोंद करा.";
                case "hi" -> "नियमित घर का दौरा, पर्याप्त पानी और समय पर जांच जारी रखें। कोई नया लक्षण दिखने पर तुरंत दर्ज करें।";
                default -> "Continue routine follow-up visits, good hydration, and scheduled check-ups. Record any new symptoms promptly.";
            });
        } else {
            String top = fired.stream()
                    .sorted(Comparator.comparingInt(RiskSnapshot.FiredRule::getPoints).reversed())
                    .limit(2)
                    .map(RiskSnapshot.FiredRule::getLabel)
                    .reduce((a, b) -> a + " and " + b)
                    .orElse("");
            exp.setHeadline(switch (lang) {
                case "mr" -> levelLabel(level, "mr") + " जोखीम कारण: " + top + " (गुण " + snapshot.getScore() + ").";
                case "hi" -> levelLabel(level, "hi") + " जोखिम कारण: " + top + " (अंक " + snapshot.getScore() + ").";
                default -> levelLabel(level, "en") + " risk because of " + top + " (score " + snapshot.getScore() + ").";
            });
            exp.setWhyItMatters(switch (lang) {
                case "mr" -> "हा सारांश सक्रिय नियमांवर आधारित आहे. लक्षणे वाढल्यास किंवा ताप/श्वास घ्यायला त्रास झाल्यास त्वरित रेफर करा.";
                case "hi" -> "यह सारांश सक्रिय नियमों पर आधारित है। लक्षण बढ़ने या बुखार/सांस की तकलीफ होने पर तुरंत रेफर करें।";
                default -> "This summary is based on the active illustrative rules. Keep close follow-up and refer immediately if warning signs such as fever or breathing trouble appear.";
            });
        }

        exp.setCombinedReasoning(buildFallbackCombinedReasoning(snapshot, mlOpinion, mlIsCached, weather, lang));
        exp.setMlStatusPill(computeMlStatusPill(mlOpinion, mlIsCached));
        exp.setCitations(List.of());
        exp.setPlainSteps(buildPlainSteps(level, lang));
        exp.setComparison(buildComparisonText(snapshot, lang));
        exp.setArithmeticSteps(buildArithmeticSteps(snapshot, rules, lang));
        exp.setGrounded(false);
        exp.setNoGuidelineMatch(true);
        exp.setSourceMode("template_fallback");
        exp.setLanguage(lang);
        exp.setGeneratedAt(Instant.now());
        return exp;
    }

    private String computeMlStatusPill(RiskSnapshot.MlSecondOpinion ml, boolean cached) {
        if (ml == null) return "ML offline - using rule + cached context";
        return cached ? "ML cached" : "ML live";
    }

    private String buildFallbackCombinedReasoning(
            RiskSnapshot snapshot,
            RiskSnapshot.MlSecondOpinion ml,
            boolean mlCached,
            WeatherService.WeatherContextDto weather,
            String lang
    ) {
        boolean isRf = snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG;
        String rulePart = isRf
                ? "Rule engine triggered Red Flag (Refer Immediately) and bypassed point scoring."
                : "Rule engine scored " + snapshot.getScore() + " points (" + snapshot.getLevel() + ").";
        String mlPart = ml != null
                ? " The experimental ML model (" + (mlCached ? "cached" : "live") + ") estimated "
                + Math.round(ml.getProbability() * 100) + "% (" + ml.getLabel().replace("_", " ") + ")."
                : " The experimental ML check is currently offline; guidance relies on deterministic rules and cached context.";
        String wxPart = (weather != null && weather.available())
                ? " Current local weather is " + String.format(Locale.ROOT, "%.1f°C", weather.temperatureC() != null ? weather.temperatureC() : 0.0)
                + ", " + (weather.humidityPct() != null ? Math.round(weather.humidityPct()) + "% humidity" : "")
                + " (illustrative context only)."
                : "";
        if ("mr".equals(lang)) {
            return (isRf ? "नियम इंजिनने रेड फ्लॅग (तात्काळ संदर्भ) लागू केला आहे." : "नियम इंजिन गुण: " + snapshot.getScore() + " (" + snapshot.getLevel() + ").")
                    + (ml != null ? " प्रायोगिक ML अंदाज: " + Math.round(ml.getProbability() * 100) + "%." : " प्रायोगिक ML सध्या ऑफलाइन आहे; निर्णय नियमांवर आधारित आहे.")
                    + wxPart;
        }
        if ("hi".equals(lang)) {
            return (isRf ? "नियम इंजन ने रेड फ्लैग (तुरंत रेफर) लागू किया है।" : "नियम इंजन अंक: " + snapshot.getScore() + " (" + snapshot.getLevel() + ")।")
                    + (ml != null ? " प्रायोगिक ML अनुमान: " + Math.round(ml.getProbability() * 100) + "%।" : " प्रायोगिक ML अभी ऑफ़लाइन है; निर्णय नियमों पर आधारित है।")
                    + wxPart;
        }
        return rulePart + mlPart + wxPart;
    }

    public String computeMlComparisonStatus(RiskSnapshot snapshot) {
        if (snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
            return "RED_FLAG_OVERRIDE";
        }
        RiskSnapshot.MlSecondOpinion ml = snapshot.getMlSecondOpinion();
        if (ml == null) {
            return "ML_UNAVAILABLE";
        }
        String ruleLvl = snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW";
        String mlLvl = ml.getLabel() != null ? ml.getLabel().toUpperCase(Locale.ROOT) : "";
        boolean bothHigh = "HIGH".equals(ruleLvl) && (mlLvl.contains("HIGH") || ml.getProbability() >= 0.65);
        boolean bothLow = "LOW".equals(ruleLvl) && (mlLvl.contains("LOW") || ml.getProbability() < 0.35);
        boolean bothMod = "MODERATE".equals(ruleLvl) && (mlLvl.contains("MOD") || (ml.getProbability() >= 0.35 && ml.getProbability() < 0.65));
        return (bothHigh || bothLow || bothMod) ? "AGREE" : "DISAGREE";
    }

    public String buildComparisonText(RiskSnapshot snapshot, String lang) {
        String status = computeMlComparisonStatus(snapshot);
        return switch (status) {
            case "RED_FLAG_OVERRIDE" -> switch (lang) {
                case "mr" -> "धोक्याच्या लक्षणाचा नियम प्राधान्य: नियम इंजिनने तात्काळ संदर्भ ठरवला आहे. ML आणि गुणमोजणी वगळली आहे.";
                case "hi" -> "चेतावनी संकेत नियम प्राथमिकता: नियम इंजन ने तुरंत रेफरल तय किया है। ML और अंक गिनती छोड़ी गई है।";
                default -> "Red-flag override: the deterministic rule engine triggered immediate referral and bypassed scoring and ML.";
            };
            case "ML_UNAVAILABLE" -> switch (lang) {
                case "mr" -> "प्रायोगिक मॉडेल उपलब्ध नाही. नियम-आधारित जोखीम स्तर अपरिवर्तित आहे.";
                case "hi" -> "प्रायोगिक मॉडल उपलब्ध नहीं है। नियम-आधारित जोखिम स्तर अपरिवर्तित है।";
                default -> "Model unavailable. Rule-based result is unchanged.";
            };
            case "AGREE" -> switch (lang) {
                case "mr" -> "सहमत: नियम आणि प्रायोगिक मॉडेल दोघांचेही मत समान आहे. अंतिम स्तर नेहमी नियम इंजिन ठरवते.";
                case "hi" -> "सहमत: नियम और प्रायोगिक मॉडल दोनों सहमत हैं। अंतिम स्तर हमेशा नियम इंजन तय करता है।";
                default -> "Agree: both the rule engine and the experimental model align. Final risk level, red flags, and tasks always come from the rule engine.";
            };
            default -> switch (lang) {
                case "mr" -> "असहमत: प्रायोगिक मॉडेल वेगळा स्तर सुचवते; डॉक्टरांनी पुनरावलोकन करावे. अंतिम स्तर नेहमी नियम इंजिन ठरवते.";
                case "hi" -> "असहमत: प्रायोगिक मॉडल अलग स्तर सुझाता है; डॉक्टर को समीक्षा करनी चाहिए। अंतिम स्तर हमेशा नियम इंजन तय करता है।";
                default -> "Disagree: the experimental model suggests a different band; a doctor should review. Final risk level, red flags, and tasks always come from the rule engine.";
            };
        };
    }

    /**
     * Patient-grounded ASHA Q&A agent backed by MongoDB `agent_messages`.
     * Strips ALL direct identifiers (no name, ABHA, provisionalId, syntheticId, phone, village/district)
     * before sending context to the LLM service.
     */
    public AgentMessage askPatientAgent(
            Patient patient,
            List<PatientEvent> recentEvents,
            List<TaskItem> openTasks,
            RiskSnapshot latestRisk,
            String question,
            String language,
            String askedBy
    ) {
        return askPatientAgent(patient, recentEvents, openTasks, latestRisk, question, language, askedBy, null);
    }

    public AgentMessage askPatientAgent(
            Patient patient,
            List<PatientEvent> recentEvents,
            List<TaskItem> openTasks,
            RiskSnapshot latestRisk,
            String question,
            String language,
            String askedBy,
            WeatherService.WeatherContextDto weather
    ) {
        String lang = normalizeLang(language);

        Map<String, Object> deidContext = new LinkedHashMap<>();
        deidContext.put("age_band", ageBand(patient.getAge()));
        deidContext.put("sex", patient.getSex());
        deidContext.put("genotype", patient.getGenotype() != null ? patient.getGenotype() : "unknown");
        deidContext.put("on_hydroxyurea", patient.isOnHydroxyurea());
        deidContext.put("is_pregnant", patient.isPregnant());
        deidContext.put("prior_crises_12m", patient.getPriorCrises12m());
        deidContext.put("last_visit_date", patient.getLastVisitDate() != null ? patient.getLastVisitDate().toString() : null);
        deidContext.put("last_cbc_date", patient.getLastCbcDate() != null ? patient.getLastCbcDate().toString() : null);

        if (latestRisk != null) {
            deidContext.put("risk_level", latestRisk.getLevel() != null ? latestRisk.getLevel().name() : "LOW");
            deidContext.put("risk_score", latestRisk.getScore());
            deidContext.put("red_flag_reasons", latestRisk.getRedFlagReasons() != null ? latestRisk.getRedFlagReasons() : List.of());
            deidContext.put("fired_rules", latestRisk.getFiredRules() != null
                    ? latestRisk.getFiredRules().stream().map(r -> r.getLabel() + " (" + r.getDetail() + ", +" + r.getPoints() + ")").toList()
                    : List.of());
        }

        List<Map<String, Object>> eventSummaries = new ArrayList<>();
        if (recentEvents != null) {
            recentEvents.stream().limit(8).forEach(ev -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("type", ev.getType());
                m.put("date", ev.getEventDate() != null ? ev.getEventDate().toString() : null);
                m.put("severity", ev.getSeverity());
                if (ev.getFeverDays() != null) m.put("fever_days", ev.getFeverDays());
                if (ev.getMissedDoseReason() != null) m.put("missed_dose_reason", ev.getMissedDoseReason());
                if (ev.getNotes() != null && !ev.getNotes().isBlank()) {
                    // Strip any accidental phone/digit sequences >= 6 chars from notes before LLM
                    m.put("note", ev.getNotes().replaceAll("\\b\\d{6,}\\b", "[redacted]"));
                }
                eventSummaries.add(m);
            });
        }
        deidContext.put("recent_events", eventSummaries);

        List<String> taskSummaries = new ArrayList<>();
        if (openTasks != null) {
            openTasks.stream()
                    .filter(t -> t.getStatus() == TaskItem.Status.OPEN || t.getStatus() == TaskItem.Status.ESCALATED)
                    .limit(6)
                    .forEach(t -> taskSummaries.add(t.getTitle() + " (due " + t.getDueDate() + ", " + t.getPriority() + ")"));
        }
        deidContext.put("open_tasks", taskSummaries);
        if (weather != null && weather.available()) {
            // De-identified weather flags only (NO district/village strings)
            deidContext.put("weather_flags", Map.of(
                    "flags", weather.flags() != null ? weather.flags() : List.of(),
                    "modifier_points", weather.modifierPoints()
            ));
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("question", question.trim());
        payload.put("language", lang);
        payload.put("patient_context", deidContext);

        AgentMessage msg = new AgentMessage();
        msg.setPatientId(patient.getId());
        msg.setAskedBy(askedBy);
        msg.setQuestion(question.trim());
        msg.setLanguage(lang);
        msg.setCreatedAt(Instant.now());
        msg.setDisclaimer("Decision support only. Not a diagnosis or prescription.");

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> res = restClient.post()
                    .uri("/agent/ask")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            if (res != null && res.get("answer") != null) {
                msg.setAnswer(String.valueOf(res.get("answer")));
                msg.setSourceMode(res.get("source_mode") != null ? String.valueOf(res.get("source_mode")) : "nvidia_nim_rag");
                msg.setNoGuidelineMatch(Boolean.TRUE.equals(res.get("no_guideline_match")));
                if (res.get("disclaimer") != null) {
                    msg.setDisclaimer(String.valueOf(res.get("disclaimer")));
                }
                List<RiskSnapshot.Citation> citations = new ArrayList<>();
                java.util.Set<String> seenChunkIds = new java.util.LinkedHashSet<>();
                if (res.get("citations") instanceof List<?> rawList) {
                    for (Object item : rawList) {
                        if (item instanceof Map<?, ?> cm) {
                            String chunkId = cm.get("chunkId") != null ? String.valueOf(cm.get("chunkId")).trim() : "";
                            if (chunkId.isEmpty() || !seenChunkIds.add(chunkId)) continue;
                            Integer page = null;
                            if (cm.get("page") instanceof Number n) page = n.intValue();
                            citations.add(new RiskSnapshot.Citation(
                                    chunkId,
                                    cm.get("source") != null ? String.valueOf(cm.get("source")) : "Clinical Guideline",
                                    page,
                                    cm.get("excerpt") != null ? String.valueOf(cm.get("excerpt")) : ""
                            ));
                        }
                    }
                }
                msg.setCitations(citations);
            } else {
                populateAgentFallback(msg, latestRisk, lang);
            }
        } catch (Exception ex) {
            log.debug("Agent service unavailable, using deterministic fallback: {}", ex.getMessage());
            populateAgentFallback(msg, latestRisk, lang);
        }

        return agentMessageRepository.save(msg);
    }

    private void populateAgentFallback(AgentMessage msg, RiskSnapshot risk, String lang) {
        String level = risk != null && risk.getLevel() != null ? risk.getLevel().name() : "LOW";
        msg.setSourceMode("template_fallback");
        msg.setNoGuidelineMatch(true);
        msg.setCitations(List.of());
        msg.setAnswer(switch (lang) {
            case "mr" -> "AI सहाय्यक सध्या उपलब्ध नाही. नियम-आधारित स्तर: " + level + ". कोणतीही धोक्याची लक्षणे (ताप, छातीत दुखणे, श्वास घेण्यास त्रास) असल्यास 108 वर कॉल करून तात्काळ संदर्भित करा. हा सल्ला निदान किंवा औषधोपचार नाही.";
            case "hi" -> "AI सहायक अभी उपलब्ध नहीं है। नियम-आधारित स्तर: " + level + "। कोई भी चेतावनी संकेत (बुखार, सीने में दर्द, साँस की तकलीफ) होने पर 108 पर कॉल कर तुरंत रेफर करें। यह निदान या उपचार नहीं है।";
            default -> "AI assistant is temporarily unavailable. Current rule-based level is " + level + ". If any warning sign (fever, chest pain, breathlessness, stroke signs, or severe pallor with pain) is present, call 108 and refer immediately. Decision support only, not a diagnosis or prescription.";
        });
    }

    public List<String> buildArithmeticSteps(RiskSnapshot snapshot, RulesConfig rules, String lang) {
        List<String> steps = new ArrayList<>();
        if (snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
            steps.add(switch (lang) {
                case "mr" -> "पायरी 1: धोक्याची लक्षणे प्रथम तपासली जातात. कोणतेही लक्षण जुळल्यास गुणमोजणी वगळून 'तात्काळ संदर्भ द्या' लागू होते.";
                case "hi" -> "चरण 1: चेतावनी संकेत पहले जांचे जाते हैं। कोई संकेत मिलने पर अंक गिनती छोड़कर 'तुरंत रेफर करें' लागू होता है।";
                default -> "Step 1: Warning signs are checked first. Because a warning sign matched, scoring is bypassed and 'Refer Immediately' applies.";
            });
            return steps;
        }
        int running = 0;
        List<RiskSnapshot.FiredRule> fired = snapshot.getFiredRules() != null ? snapshot.getFiredRules() : List.of();
        if (fired.isEmpty()) {
            steps.add("0 points matched.");
        } else {
            for (RiskSnapshot.FiredRule r : fired) {
                int next = running + r.getPoints();
                steps.add(running + " + " + r.getPoints() + " (" + r.getLabel() + ") = " + next);
                running = next;
            }
        }
        RulesConfig.Thresholds t = rules.getThresholds();
        steps.add("Total = " + snapshot.getScore() + " | Bands: 0-" + t.getLowMax() + " LOW, "
                + (t.getLowMax() + 1) + "-" + t.getModerateMax() + " MODERATE, " + t.getHighMin() + "+ HIGH.");
        return steps;
    }

    private List<String> buildPlainSteps(RiskSnapshot.Level level, String lang) {
        if (level == RiskSnapshot.Level.RED_FLAG) {
            return switch (lang) {
                case "mr" -> List.of("108 वर कॉल करा किंवा जवळच्या आरोग्य केंद्रात पाठवा.", "रेफरल नोंद तयार करा आणि फॉलो-अप ठेवा.");
                case "hi" -> List.of("108 पर कॉल करें या नजदीकी स्वास्थ्य केंद्र भेजें।", "रेफरल दर्ज करें और फॉलो-अप करें।");
                default -> List.of("Call 108 or arrange urgent transport to the nearest health facility.", "Record the referral and track follow-up until reached.");
            };
        }
        if (level == RiskSnapshot.Level.HIGH) {
            return switch (lang) {
                case "mr" -> List.of("आजच गृहभेट किंवा डॉक्टरांशी संपर्क साधा.", "धोक्याची लक्षणे दिसल्यास त्वरित रेफर करा.");
                case "hi" -> List.of("आज ही घर का दौरा या डॉक्टर से संपर्क करें।", "चेतावनी संकेत दिखने पर तुरंत रेफर करें।");
                default -> List.of("Prioritize follow-up today and inform the PHC doctor if needed.", "Watch for warning signs and refer immediately if any appear.");
            };
        }
        return switch (lang) {
            case "mr" -> List.of("नियमित फॉलो-अप तारीख पाळा.", "कुटुंबाला पाणी पिणे आणि तपासणीबद्दल आठवण करून द्या.");
            case "hi" -> List.of("नियमित फॉलो-अप तारीख का पालन करें।", "परिवार को पानी और जांच के बारे में याद दिलाएं।");
            default -> List.of("Keep the next scheduled follow-up visit.", "Remind the family about hydration and routine check-ups.");
        };
    }

    private String levelLabel(RiskSnapshot.Level level, String lang) {
        return switch (level) {
            case RED_FLAG -> switch (lang) { case "mr" -> "तात्काळ संदर्भ"; case "hi" -> "तुरंत रेफर"; default -> "Red Flag"; };
            case HIGH -> switch (lang) { case "mr" -> "उच्च"; case "hi" -> "उच्च"; default -> "High"; };
            case MODERATE -> switch (lang) { case "mr" -> "मध्यम"; case "hi" -> "मध्यम"; default -> "Moderate"; };
            case LOW -> switch (lang) { case "mr" -> "कमी"; case "hi" -> "कम"; default -> "Low"; };
        };
    }

    private String ageBand(int age) {
        if (age < 2) return "under_2";
        if (age < 5) return "2_to_4";
        if (age < 13) return "5_to_12";
        if (age < 18) return "13_to_17";
        if (age < 40) return "18_to_39";
        if (age < 60) return "40_to_59";
        return "60_plus";
    }

    private String normalizeLang(String lang) {
        if (lang == null) return "en";
        String l = lang.trim().toLowerCase(Locale.ROOT);
        if (l.startsWith("mr")) return "mr";
        if (l.startsWith("hi")) return "hi";
        return "en";
    }
}
