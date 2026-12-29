package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "referrals")
public class Referral {
    public enum Status { REFERRED, REACHED, ADMITTED, DISCHARGED, PENDING, IN_TRANSIT, COMPLETED }

    @Id
    private String id;
    @Indexed
    private String patientId;
    private String village;
    private String reason;
    private Status status = Status.REFERRED;
    @Indexed
    private Instant referredAt;
    private Instant reachedAt;
    private boolean escalated;
    private Instant escalatedAt;
    private String createdBy;
    private String notes;
    private String facilityId;
    private Integer ambulanceEtaMinutes;
    private Instant admittedAt;
    private Instant dischargedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public Instant getReferredAt() { return referredAt; }
    public void setReferredAt(Instant referredAt) { this.referredAt = referredAt; }
    public Instant getReachedAt() { return reachedAt; }
    public void setReachedAt(Instant reachedAt) { this.reachedAt = reachedAt; }
    public boolean isEscalated() { return escalated; }
    public void setEscalated(boolean escalated) { this.escalated = escalated; }
    public Instant getEscalatedAt() { return escalatedAt; }
    public void setEscalatedAt(Instant escalatedAt) { this.escalatedAt = escalatedAt; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getFacilityId() { return facilityId; }
    public void setFacilityId(String facilityId) { this.facilityId = facilityId; }
    public Integer getAmbulanceEtaMinutes() { return ambulanceEtaMinutes; }
    public void setAmbulanceEtaMinutes(Integer ambulanceEtaMinutes) { this.ambulanceEtaMinutes = ambulanceEtaMinutes; }
    public Instant getAdmittedAt() { return admittedAt; }
    public void setAdmittedAt(Instant admittedAt) { this.admittedAt = admittedAt; }
    public Instant getDischargedAt() { return dischargedAt; }
    public void setDischargedAt(Instant dischargedAt) { this.dischargedAt = dischargedAt; }
}
