package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

@Document(collection = "tasks")
@CompoundIndex(name = "patient_type_status_idx", def = "{'patientId': 1, 'type': 1, 'status': 1}")
public class TaskItem {
    public static final String TYPE_OVERDUE_VISIT = "overdue_visit";
    public static final String TYPE_MISSED_DOSE = "missed_dose";
    public static final String TYPE_CBC_DUE = "cbc_due";
    public static final String TYPE_REFERRAL_FOLLOWUP = "referral_followup";

    public enum Status { OPEN, DONE, ESCALATED }

    @Id
    private String id;
    @Indexed
    private String patientId;
    private String type; // overdue_visit | missed_dose | cbc_due | referral_followup
    @Indexed
    private LocalDate dueDate;
    private Status status = Status.OPEN;
    private String assignedTo;
    private String priority = "NORMAL"; // NORMAL | HIGH | URGENT
    private String title;
    private String notes;
    private String referralId;
    private Instant createdAt;
    private Instant updatedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getAssignedTo() { return assignedTo; }
    public void setAssignedTo(String assignedTo) { this.assignedTo = assignedTo; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getReferralId() { return referralId; }
    public void setReferralId(String referralId) { this.referralId = referralId; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
