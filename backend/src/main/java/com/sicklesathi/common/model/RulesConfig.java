package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "rules")
public class RulesConfig {
    public static class Thresholds {
        private int lowMax = 3;
        private int moderateMax = 6;
        private int highMin = 7;

        public int getLowMax() { return lowMax; }
        public void setLowMax(int lowMax) { this.lowMax = lowMax; }
        public int getModerateMax() { return moderateMax; }
        public void setModerateMax(int moderateMax) { this.moderateMax = moderateMax; }
        public int getHighMin() { return highMin; }
        public void setHighMin(int highMin) { this.highMin = highMin; }
    }

    public static class OutbreakThreshold {
        private int minCases = 3;
        private int windowHours = 48;
        private double radiusKm = 10.0;
        private String source = "Illustrative surveillance signal rule";
        private String reviewStatus = "pending clinical review";

        public int getMinCases() { return minCases; }
        public void setMinCases(int minCases) { this.minCases = minCases; }
        public int getWindowHours() { return windowHours; }
        public void setWindowHours(int windowHours) { this.windowHours = windowHours; }
        public double getRadiusKm() { return radiusKm; }
        public void setRadiusKm(double radiusKm) { this.radiusKm = radiusKm; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getReviewStatus() { return reviewStatus; }
        public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    }

    public static class PregnancyThresholds {
        private int systolicHighMmHg = 140;
        private int diastolicHighMmHg = 90;
        private String source = "WHO / MoHFW ANC hypertension screening threshold";
        private String reviewStatus = "pending clinical review";

        public int getSystolicHighMmHg() { return systolicHighMmHg; }
        public void setSystolicHighMmHg(int systolicHighMmHg) { this.systolicHighMmHg = systolicHighMmHg; }
        public int getDiastolicHighMmHg() { return diastolicHighMmHg; }
        public void setDiastolicHighMmHg(int diastolicHighMmHg) { this.diastolicHighMmHg = diastolicHighMmHg; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getReviewStatus() { return reviewStatus; }
        public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    }

    public static class MuacThresholds {
        private double samMaxCm = 11.5;
        private double mamMaxCm = 12.5;
        private int minAgeMonths = 6;
        private int maxAgeMonths = 59;
        private String source = "WHO Child Growth Standards (MUAC 6-59 months)";
        private String reviewStatus = "pending clinical review";

        public double getSamMaxCm() { return samMaxCm; }
        public void setSamMaxCm(double samMaxCm) { this.samMaxCm = samMaxCm; }
        public double getMamMaxCm() { return mamMaxCm; }
        public void setMamMaxCm(double mamMaxCm) { this.mamMaxCm = mamMaxCm; }
        public int getMinAgeMonths() { return minAgeMonths; }
        public void setMinAgeMonths(int minAgeMonths) { this.minAgeMonths = minAgeMonths; }
        public int getMaxAgeMonths() { return maxAgeMonths; }
        public void setMaxAgeMonths(int maxAgeMonths) { this.maxAgeMonths = maxAgeMonths; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getReviewStatus() { return reviewStatus; }
        public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    }

    public static class WeightRule {
        private String id;
        private String label;
        private String field;
        private String operator;
        private Object value;
        private Integer min;
        private Integer max;
        private int points;
        private String category;
        private String source;
        private String reviewStatus = "pending clinical review";

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public String getField() { return field; }
        public void setField(String field) { this.field = field; }
        public String getOperator() { return operator; }
        public void setOperator(String operator) { this.operator = operator; }
        public Object getValue() { return value; }
        public void setValue(Object value) { this.value = value; }
        public Integer getMin() { return min; }
        public void setMin(Integer min) { this.min = min; }
        public Integer getMax() { return max; }
        public void setMax(Integer max) { this.max = max; }
        public int getPoints() { return points; }
        public void setPoints(int points) { this.points = points; }
        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getReviewStatus() { return reviewStatus; }
        public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    }

    public static class RedFlagRule {
        private String id;
        private String label;
        private String message = "Refer Immediately";
        private boolean enabled = true;
        private String pathway = "sickle_cell";
        private String source;
        private String reviewStatus = "pending clinical review";

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getPathway() { return pathway; }
        public void setPathway(String pathway) { this.pathway = pathway; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getReviewStatus() { return reviewStatus; }
        public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    }

    @Id
    private String id;
    private String version = "1.0.0";
    private String disclaimer = "Illustrative weights. Clinical review required.";
    private String redFlagMessage = "Refer Immediately";
    private int referralEscalationHours = 24;
    private int lookbackDays = 14;
    private int cbcDueDays = 75;
    private int vaccineIntervalDays = 365;
    private int overdueVisitDays = 30;
    private int severelyOverdueVisitDays = 60;
    private double extremeTempLowC = 15.0;
    private double extremeTempHighC = 38.0;
    private double weatherHighHumidityPct = 80.0;
    private double weatherHighWindKmh = 30.0;
    private int weatherModifierPoints = 1;
    private int missionListSize = 5;
    private String smsFormatVersion = "SS1";
    private String reviewStatus = "pending clinical review";
    private OutbreakThreshold outbreakThreshold = new OutbreakThreshold();
    private PregnancyThresholds pregnancyThresholds = new PregnancyThresholds();
    private MuacThresholds muacThresholds = new MuacThresholds();
    private Thresholds thresholds = new Thresholds();
    private List<WeightRule> weights = new ArrayList<>();
    private List<RedFlagRule> redFlags = new ArrayList<>();
    private String updatedBy;
    private Instant updatedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getVersion() { return version; }
    public void setVersion(String version) { this.version = version; }
    public String getDisclaimer() { return disclaimer; }
    public void setDisclaimer(String disclaimer) { this.disclaimer = disclaimer; }
    public String getRedFlagMessage() { return redFlagMessage; }
    public void setRedFlagMessage(String redFlagMessage) { this.redFlagMessage = redFlagMessage; }
    public int getReferralEscalationHours() { return referralEscalationHours; }
    public void setReferralEscalationHours(int referralEscalationHours) { this.referralEscalationHours = referralEscalationHours; }
    public int getLookbackDays() { return lookbackDays; }
    public void setLookbackDays(int lookbackDays) { this.lookbackDays = lookbackDays; }
    public int getCbcDueDays() { return cbcDueDays; }
    public void setCbcDueDays(int cbcDueDays) { this.cbcDueDays = cbcDueDays; }
    public int getVaccineIntervalDays() { return vaccineIntervalDays; }
    public void setVaccineIntervalDays(int vaccineIntervalDays) { this.vaccineIntervalDays = vaccineIntervalDays; }
    public int getOverdueVisitDays() { return overdueVisitDays; }
    public void setOverdueVisitDays(int overdueVisitDays) { this.overdueVisitDays = overdueVisitDays; }
    public int getSeverelyOverdueVisitDays() { return severelyOverdueVisitDays; }
    public void setSeverelyOverdueVisitDays(int severelyOverdueVisitDays) { this.severelyOverdueVisitDays = severelyOverdueVisitDays; }
    public double getExtremeTempLowC() { return extremeTempLowC; }
    public void setExtremeTempLowC(double extremeTempLowC) { this.extremeTempLowC = extremeTempLowC; }
    public double getExtremeTempHighC() { return extremeTempHighC; }
    public void setExtremeTempHighC(double extremeTempHighC) { this.extremeTempHighC = extremeTempHighC; }
    public double getWeatherHighHumidityPct() { return weatherHighHumidityPct; }
    public void setWeatherHighHumidityPct(double weatherHighHumidityPct) { this.weatherHighHumidityPct = weatherHighHumidityPct; }
    public double getWeatherHighWindKmh() { return weatherHighWindKmh; }
    public void setWeatherHighWindKmh(double weatherHighWindKmh) { this.weatherHighWindKmh = weatherHighWindKmh; }
    public int getWeatherModifierPoints() { return weatherModifierPoints; }
    public void setWeatherModifierPoints(int weatherModifierPoints) { this.weatherModifierPoints = weatherModifierPoints; }
    public int getMissionListSize() { return missionListSize; }
    public void setMissionListSize(int missionListSize) { this.missionListSize = missionListSize; }
    public String getSmsFormatVersion() { return smsFormatVersion; }
    public void setSmsFormatVersion(String smsFormatVersion) { this.smsFormatVersion = smsFormatVersion; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public OutbreakThreshold getOutbreakThreshold() { return outbreakThreshold; }
    public void setOutbreakThreshold(OutbreakThreshold outbreakThreshold) { this.outbreakThreshold = outbreakThreshold; }
    public PregnancyThresholds getPregnancyThresholds() { return pregnancyThresholds; }
    public void setPregnancyThresholds(PregnancyThresholds pregnancyThresholds) { this.pregnancyThresholds = pregnancyThresholds; }
    public MuacThresholds getMuacThresholds() { return muacThresholds; }
    public void setMuacThresholds(MuacThresholds muacThresholds) { this.muacThresholds = muacThresholds; }
    public Thresholds getThresholds() { return thresholds; }
    public void setThresholds(Thresholds thresholds) { this.thresholds = thresholds; }
    public List<WeightRule> getWeights() { return weights; }
    public void setWeights(List<WeightRule> weights) { this.weights = weights; }
    public List<RedFlagRule> getRedFlags() { return redFlags; }
    public void setRedFlags(List<RedFlagRule> redFlags) { this.redFlags = redFlags; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
