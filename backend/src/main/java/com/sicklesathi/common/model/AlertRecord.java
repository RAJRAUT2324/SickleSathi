package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "alerts")
@CompoundIndex(name = "alert_status_severity_idx", def = "{'status': 1, 'severity': 1, 'createdAt': -1}")
public class AlertRecord {
    public enum Severity { AMBER, RED }
    public enum Channel { SYNC, SMS_FALLBACK }
    public enum Status { OPEN, ACKNOWLEDGED, RESOLVED }

    @Id
    private String id;
    @Indexed
    private String patientId;
    private String eventId;
    private Severity severity = Severity.AMBER;
    private int ruleScore;
    private String pathway;
    private List<String> reasons = new ArrayList<>();
    private Channel channel = Channel.SYNC;
    private String smsPayload; // max 160 chars, no PII
    private Status status = Status.OPEN;
    @Indexed
    private String assignedFacilityId;
    @Indexed
    private Instant createdAt;
    private Instant acknowledgedAt;
    private String acknowledgedBy;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }
    public Severity getSeverity() { return severity; }
    public void setSeverity(Severity severity) { this.severity = severity; }
    public int getRuleScore() { return ruleScore; }
    public void setRuleScore(int ruleScore) { this.ruleScore = ruleScore; }
    public String getPathway() { return pathway; }
    public void setPathway(String pathway) { this.pathway = pathway; }
    public List<String> getReasons() { return reasons; }
    public void setReasons(List<String> reasons) { this.reasons = reasons; }
    public Channel getChannel() { return channel; }
    public void setChannel(Channel channel) { this.channel = channel; }
    public String getSmsPayload() { return smsPayload; }
    public void setSmsPayload(String smsPayload) { this.smsPayload = smsPayload; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getAssignedFacilityId() { return assignedFacilityId; }
    public void setAssignedFacilityId(String assignedFacilityId) { this.assignedFacilityId = assignedFacilityId; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }
    public String getAcknowledgedBy() { return acknowledgedBy; }
    public void setAcknowledgedBy(String acknowledgedBy) { this.acknowledgedBy = acknowledgedBy; }
}
