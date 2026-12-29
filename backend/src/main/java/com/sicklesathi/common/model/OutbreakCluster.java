package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.data.mongodb.core.index.GeoSpatialIndexType;
import org.springframework.data.mongodb.core.index.GeoSpatialIndexed;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "outbreak_clusters")
public class OutbreakCluster {
    @Id
    private String id;
    @Indexed
    private String district;
    private List<String> villages = new ArrayList<>();
    private String symptomGroup;
    private int caseCount;
    private int windowHours;
    private String severity; // WATCH | ELEVATED
    @GeoSpatialIndexed(type = GeoSpatialIndexType.GEO_2DSPHERE)
    private GeoJsonPoint centroid;
    private String ruleNote = "Surveillance signal, not a confirmed outbreak";
    @Indexed
    private Instant detectedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public List<String> getVillages() { return villages; }
    public void setVillages(List<String> villages) { this.villages = villages; }
    public String getSymptomGroup() { return symptomGroup; }
    public void setSymptomGroup(String symptomGroup) { this.symptomGroup = symptomGroup; }
    public int getCaseCount() { return caseCount; }
    public void setCaseCount(int caseCount) { this.caseCount = caseCount; }
    public int getWindowHours() { return windowHours; }
    public void setWindowHours(int windowHours) { this.windowHours = windowHours; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public GeoJsonPoint getCentroid() { return centroid; }
    public void setCentroid(GeoJsonPoint centroid) { this.centroid = centroid; }
    public String getRuleNote() { return ruleNote; }
    public void setRuleNote(String ruleNote) { this.ruleNote = ruleNote; }
    public Instant getDetectedAt() { return detectedAt; }
    public void setDetectedAt(Instant detectedAt) { this.detectedAt = detectedAt; }
}
