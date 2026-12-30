package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Document(collection = "events")
@CompoundIndex(name = "patient_eventDate_idx", def = "{'patientId': 1, 'eventDate': -1}")
public class PatientEvent {
    public static final String TYPE_FEVER = "fever";
    public static final String TYPE_PAIN = "pain";
    public static final String TYPE_LOW_FLUID = "low_fluid";
    public static final String TYPE_INFECTION = "infection";
    public static final String TYPE_MISSED_DOSE = "missed_dose";
    public static final String TYPE_VISIT = "visit";
    public static final String TYPE_REFERRAL = "referral";
    public static final String TYPE_BREATHLESSNESS = "breathlessness";
    public static final String TYPE_PALLOR = "pallor";
    public static final String TYPE_DOCTOR_VISIT = "DOCTOR_VISIT";
    public static final String TYPE_HOME_CHECK = "HOME_CHECK";

    @Id
    private String id;
    @Indexed
    private String patientId;
    private String type; // fever | pain | low_fluid | infection | missed_dose | visit | referral | breathlessness | pallor
    @Indexed
    private LocalDate eventDate;
    private Instant enteredAt;
    private Integer severity; // 0-10
    private String missedDoseReason; // forgot | stockout
    private String recordedBy;
    private String recordedByRole; // ASHA | DOCTOR | PHC_NURSE | ADMIN
    private String source; // ASHA_PORTAL | DOCTOR_PORTAL
    private boolean syncedFromOffline;
    @Indexed(unique = true, sparse = true)
    private String clientEventId;

    // Optional structured flags for red-flag evaluation & scoring
    private Integer feverDays;
    private Double maxTempC;
    private boolean yellowEyes;
    private boolean severePallor;
    private List<String> redFlagCodes = new ArrayList<>();
    private String notes;
    private Map<String, Object> details;
    private String voiceTranscript;
    private String voiceLang;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public LocalDate getEventDate() { return eventDate; }
    public void setEventDate(LocalDate eventDate) { this.eventDate = eventDate; }
    public Instant getEnteredAt() { return enteredAt; }
    public void setEnteredAt(Instant enteredAt) { this.enteredAt = enteredAt; }
    public Integer getSeverity() { return severity; }
    public void setSeverity(Integer severity) { this.severity = severity; }
    public String getMissedDoseReason() { return missedDoseReason; }
    public void setMissedDoseReason(String missedDoseReason) { this.missedDoseReason = missedDoseReason; }
    public String getRecordedBy() { return recordedBy; }
    public void setRecordedBy(String recordedBy) { this.recordedBy = recordedBy; }
    public String getRecordedByRole() { return recordedByRole; }
    public void setRecordedByRole(String recordedByRole) { this.recordedByRole = recordedByRole; }
    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
    public boolean isSyncedFromOffline() { return syncedFromOffline; }
    public void setSyncedFromOffline(boolean syncedFromOffline) { this.syncedFromOffline = syncedFromOffline; }
    public String getClientEventId() { return clientEventId; }
    public void setClientEventId(String clientEventId) { this.clientEventId = clientEventId; }
    public Integer getFeverDays() { return feverDays; }
    public void setFeverDays(Integer feverDays) { this.feverDays = feverDays; }
    public Double getMaxTempC() { return maxTempC; }
    public void setMaxTempC(Double maxTempC) { this.maxTempC = maxTempC; }
    public boolean isYellowEyes() { return yellowEyes; }
    public void setYellowEyes(boolean yellowEyes) { this.yellowEyes = yellowEyes; }
    public boolean isSeverePallor() { return severePallor; }
    public void setSeverePallor(boolean severePallor) { this.severePallor = severePallor; }
    public List<String> getRedFlagCodes() { return redFlagCodes; }
    public void setRedFlagCodes(List<String> redFlagCodes) { this.redFlagCodes = redFlagCodes; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Map<String, Object> getDetails() { return details; }
    public void setDetails(Map<String, Object> details) { this.details = details; }
    public String getVoiceTranscript() { return voiceTranscript; }
    public void setVoiceTranscript(String voiceTranscript) { this.voiceTranscript = voiceTranscript; }
    public String getVoiceLang() { return voiceLang; }
    public void setVoiceLang(String voiceLang) { this.voiceLang = voiceLang; }
}
