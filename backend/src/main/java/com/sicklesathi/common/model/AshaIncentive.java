package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "asha_incentives")
@CompoundIndex(name = "asha_month_idx", def = "{'ashaId': 1, 'monthYear': -1}")
public class AshaIncentive {
    public enum Status { PENDING, APPROVED, PAID }

    @Id
    private String id;
    @Indexed
    private String ashaId;
    private String monthYear; // e.g. 2026-12
    private String activityType;
    private String patientId;
    private int amountInr;
    private Status status = Status.PENDING;
    private String rateLabel = "Illustrative rate";
    private Instant createdAt;
    private Instant approvedAt;
    private String approvedBy;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getAshaId() { return ashaId; }
    public void setAshaId(String ashaId) { this.ashaId = ashaId; }
    public String getMonthYear() { return monthYear; }
    public void setMonthYear(String monthYear) { this.monthYear = monthYear; }
    public String getActivityType() { return activityType; }
    public void setActivityType(String activityType) { this.activityType = activityType; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public int getAmountInr() { return amountInr; }
    public void setAmountInr(int amountInr) { this.amountInr = amountInr; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getRateLabel() { return rateLabel; }
    public void setRateLabel(String rateLabel) { this.rateLabel = rateLabel; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
    public String getApprovedBy() { return approvedBy; }
    public void setApprovedBy(String approvedBy) { this.approvedBy = approvedBy; }
}
