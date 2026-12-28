package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "risk_snapshots")
@CompoundIndex(name = "patient_computedAt_idx", def = "{'patientId': 1, 'computedAt': -1}")
public class RiskSnapshot {
    public enum Level { LOW, MODERATE, HIGH, RED_FLAG }

    public static class FiredRule {
        private String ruleId;
        private String label;
        private int points;
        private String detail;

        public FiredRule() {}
        public FiredRule(String ruleId, String label, int points, String detail) {
            this.ruleId = ruleId;
            this.label = label;
            this.points = points;
            this.detail = detail;
        }

        public String getRuleId() { return ruleId; }
        public void setRuleId(String ruleId) { this.ruleId = ruleId; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public int getPoints() { return points; }
        public void setPoints(int points) { this.points = points; }
        public String getDetail() { return detail; }
        public void setDetail(String detail) { this.detail = detail; }
    }

    public static class MlFeatureContribution {
        private String feature;
        private double importance;
        private String direction;

        public MlFeatureContribution() {}
        public MlFeatureContribution(String feature, double importance, String direction) {
            this.feature = feature;
            this.importance = importance;
            this.direction = direction;
        }

        public String getFeature() { return feature; }
        public void setFeature(String feature) { this.feature = feature; }
        public double getImportance() { return importance; }
        public void setImportance(double importance) { this.importance = importance; }
        public String getDirection() { return direction; }
        public void setDirection(String direction) { this.direction = direction; }
    }

    public static class MlSecondOpinion {
        private double probability;
        private String label;
        private List<MlFeatureContribution> topFeatures = new ArrayList<>();
        private String disclaimer = "Experimental model trained on synthetic data. Not clinically validated. Does not affect the risk level or red flags.";
        private String inputMode;
        private List<String> imputedDefaults = new ArrayList<>();

        public double getProbability() { return probability; }
        public void setProbability(double probability) { this.probability = probability; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public List<MlFeatureContribution> getTopFeatures() { return topFeatures; }
        public void setTopFeatures(List<MlFeatureContribution> topFeatures) { this.topFeatures = topFeatures; }
        public String getDisclaimer() { return disclaimer; }
        public void setDisclaimer(String disclaimer) { this.disclaimer = disclaimer; }
        public String getInputMode() { return inputMode; }
        public void setInputMode(String inputMode) { this.inputMode = inputMode; }
        public List<String> getImputedDefaults() { return imputedDefaults; }
        public void setImputedDefaults(List<String> imputedDefaults) { this.imputedDefaults = imputedDefaults; }
    }

    @Id
    private String id;
    @Indexed
    private String patientId;
    private int score;
    private Level level;
    private List<FiredRule> firedRules = new ArrayList<>();
    private List<String> redFlagReasons = new ArrayList<>();
    private String redFlagMessage;
    private String summaryReason;
    private String rulesVersion;
    private MlSecondOpinion mlSecondOpinion;
    @Indexed
    private Instant computedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
    public Level getLevel() { return level; }
    public void setLevel(Level level) { this.level = level; }
    public List<FiredRule> getFiredRules() { return firedRules; }
    public void setFiredRules(List<FiredRule> firedRules) { this.firedRules = firedRules; }
    public List<String> getRedFlagReasons() { return redFlagReasons; }
    public void setRedFlagReasons(List<String> redFlagReasons) { this.redFlagReasons = redFlagReasons; }
    public String getRedFlagMessage() { return redFlagMessage; }
    public void setRedFlagMessage(String redFlagMessage) { this.redFlagMessage = redFlagMessage; }
    public String getSummaryReason() { return summaryReason; }
    public void setSummaryReason(String summaryReason) { this.summaryReason = summaryReason; }
    public String getRulesVersion() { return rulesVersion; }
    public void setRulesVersion(String rulesVersion) { this.rulesVersion = rulesVersion; }
    public MlSecondOpinion getMlSecondOpinion() { return mlSecondOpinion; }
    public void setMlSecondOpinion(MlSecondOpinion mlSecondOpinion) { this.mlSecondOpinion = mlSecondOpinion; }
    public Instant getComputedAt() { return computedAt; }
    public void setComputedAt(Instant computedAt) { this.computedAt = computedAt; }
}
