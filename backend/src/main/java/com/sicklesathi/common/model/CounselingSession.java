package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.Map;

@Document(collection = "counseling_sessions")
public class CounselingSession {
    @Id
    private String id;
    private String person1Id;
    private String person2Id;
    private String status1; // NORMAL | CARRIER | DISEASE
    private String status2; // NORMAL | CARRIER | DISEASE
    private Map<String, Double> outcomeProbabilities; // disease, carrier, normal (0-100)
    private boolean referredToCounselor;
    private boolean consentPerson1;
    private boolean consentPerson2;
    private String createdBy;
    private Instant createdAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPerson1Id() { return person1Id; }
    public void setPerson1Id(String person1Id) { this.person1Id = person1Id; }
    public String getPerson2Id() { return person2Id; }
    public void setPerson2Id(String person2Id) { this.person2Id = person2Id; }
    public String getStatus1() { return status1; }
    public void setStatus1(String status1) { this.status1 = status1; }
    public String getStatus2() { return status2; }
    public void setStatus2(String status2) { this.status2 = status2; }
    public Map<String, Double> getOutcomeProbabilities() { return outcomeProbabilities; }
    public void setOutcomeProbabilities(Map<String, Double> outcomeProbabilities) { this.outcomeProbabilities = outcomeProbabilities; }
    public boolean isReferredToCounselor() { return referredToCounselor; }
    public void setReferredToCounselor(boolean referredToCounselor) { this.referredToCounselor = referredToCounselor; }
    public boolean isConsentPerson1() { return consentPerson1; }
    public void setConsentPerson1(boolean consentPerson1) { this.consentPerson1 = consentPerson1; }
    public boolean isConsentPerson2() { return consentPerson2; }
    public void setConsentPerson2(boolean consentPerson2) { this.consentPerson2 = consentPerson2; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
