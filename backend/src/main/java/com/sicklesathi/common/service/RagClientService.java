package com.sicklesathi.common.service;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.RiskSnapshot;
import com.sicklesathi.common.model.RulesConfig;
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

    public RagClientService(
            @Value("${sicklesathi.ml.base-url:http://localhost:8000}") String baseUrl,
            @Value("${sicklesathi.ml.rag-timeout-ms:6000}") int timeoutMs,
            RiskSnapshotRepository riskSnapshotRepository
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
        this.riskSnapshotRepository = riskSnapshotRepository;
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
        String lang = normalizeLang(language);
        if (snapshot.getExplanation() != null
                && lang.equalsIgnoreCase(snapshot.getExplanation().getLanguage())
                && snapshot.getExplanation().getHeadline() != null) {
            return snapshot.getExplanation();
        }

        RiskSnapshot.RagExplanation exp = callRagService(patient, snapshot, rules, lang);
        if (exp == null) {
            exp = buildTemplateFallback(snapshot, rules, lang);
        }
        snapshot.setExplanation(exp);
        if (snapshot.getId() != null) {
            riskSnapshotRepository.save(snapshot);
        }
        return exp;
    }

    private RiskSnapshot.RagExplanation callRagService(
            Patient patient,
            RiskSnapshot snapshot,
            RulesConfig rules,
            String lang
    ) {
        try {
            // Strictly de-identified payload: NO name, NO IDs, NO village/district
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("age_band", ageBand(patient.getAge()));
            payload.put("sex", patient.getSex());
            payload.put("genotype", patient.getGenotype() != null ? patient.getGenotype() : "unknown");
            payload.put("is_pregnant", patient.isPregnant());
            payload.put("on_hydroxyurea", patient.isOnHydroxyurea());
            payload.put("score", snapshot.getScore());
            payload.put("level", snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW");
            payload.put("red_flag_reasons", snapshot.getRedFlagReasons() != null ? snapshot.getRedFlagReasons() : List.of());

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
            payload.put("fired_rules", firedRulesPayload);

            if (snapshot.getMlSecondOpinion() != null) {
                Map<String, Object> ml = new LinkedHashMap<>();
                ml.put("probability", snapshot.getMlSecondOpinion().getProbability());
                ml.put("label", snapshot.getMlSecondOpinion().getLabel());
                payload.put("ml_output", ml);
            } else {
                payload.put("ml_output", null);
            }
            payload.put("language", lang);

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

    public String buildComparisonText(RiskSnapshot snapshot, String lang) {
        RiskSnapshot.MlSecondOpinion ml = snapshot.getMlSecondOpinion();
        if (ml == null) {
            return switch (lang) {
                case "mr" -> "प्रायोगिक मॉडेल उपलब्ध नाही. नियम-आधारित जोखीम स्तर अपरिवर्तित आहे.";
                case "hi" -> "प्रायोगिक मॉडल उपलब्ध नहीं है। नियम-आधारित जोखिम स्तर अपरिवर्तित है।";
                default -> "Model unavailable. Rule-based result is unchanged.";
            };
        }
        String ruleLvl = snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW";
        String mlLvl = ml.getLabel() != null ? ml.getLabel().toUpperCase(Locale.ROOT) : "";
        boolean bothHigh = ("RED_FLAG".equals(ruleLvl) || "HIGH".equals(ruleLvl)) && (mlLvl.contains("HIGH") || ml.getProbability() >= 0.6);
        boolean bothLow = "LOW".equals(ruleLvl) && (mlLvl.contains("LOW") || ml.getProbability() < 0.35);
        boolean agree = bothHigh || bothLow || ("MODERATE".equals(ruleLvl) && mlLvl.contains("MOD"));
        if (agree) {
            return switch (lang) {
                case "mr" -> "नियम आणि प्रायोगिक मॉडेल दोघांचेही मत समान आहे. अंतिम स्तर नेहमी नियम इंजिन ठरवते.";
                case "hi" -> "नियम और प्रायोगिक मॉडल दोनों सहमत हैं। अंतिम स्तर हमेशा नियम इंजन से आता है।";
                default -> "Both the rule engine and the experimental model agree. The final level always comes from the rule engine.";
            };
        }
        return switch (lang) {
            case "mr" -> "प्रायोगिक मॉडेल वेगळा स्तर सुचवते; डॉक्टरांनी पुनरावलोकन करावे. अंतिम स्तर नेहमी नियम इंजिन ठरवते.";
            case "hi" -> "प्रायोगिक मॉडल अलग स्तर सुझाता है; डॉक्टर को समीक्षा करनी चाहिए। अंतिम स्तर हमेशा नियम इंजन से आता है।";
            default -> "The experimental model suggests a different level; a doctor should review. The final level always comes from the rule engine.";
        };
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
