package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Document(collection = "tele_consults")
public class TeleConsult {
    public enum Status { WAITING, REVIEWED, REFERRED }

    @Id
    private String id;
    @Indexed
    private String patientId;
    private String submittedBy;
    private String doctorId;
    private String symptomsSummary;
    private Map<String, Object> vitalsSnapshot;
    private List<String> mediaRefs = new ArrayList<>(); // EXIF-stripped data URLs / refs (max 1MB each)
    private String voiceNoteText;
    private String doctorAdvice; // labeled "Doctor advice (demo, not a legal prescription)"
    private String doctorNotes;
    @Indexed
    private Status status = Status.WAITING;
    @Indexed
    private Instant createdAt;
    private Instant reviewedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getSubmittedBy() { return submittedBy; }
    public void setSubmittedBy(String submittedBy) { this.submittedBy = submittedBy; }
    public String getDoctorId() { return doctorId; }
    public void setDoctorId(String doctorId) { this.doctorId = doctorId; }
    public String getSymptomsSummary() { return symptomsSummary; }
    public void setSymptomsSummary(String symptomsSummary) { this.symptomsSummary = symptomsSummary; }
    public Map<String, Object> getVitalsSnapshot() { return vitalsSnapshot; }
    public void setVitalsSnapshot(Map<String, Object> vitalsSnapshot) { this.vitalsSnapshot = vitalsSnapshot; }
    public List<String> getMediaRefs() { return mediaRefs; }
    public void setMediaRefs(List<String> mediaRefs) { this.mediaRefs = mediaRefs; }
    public String getVoiceNoteText() { return voiceNoteText; }
    public void setVoiceNoteText(String voiceNoteText) { this.voiceNoteText = voiceNoteText; }
    public String getDoctorAdvice() { return doctorAdvice; }
    public void setDoctorAdvice(String doctorAdvice) { this.doctorAdvice = doctorAdvice; }
    public String getDoctorNotes() { return doctorNotes; }
    public void setDoctorNotes(String doctorNotes) { this.doctorNotes = doctorNotes; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
}
