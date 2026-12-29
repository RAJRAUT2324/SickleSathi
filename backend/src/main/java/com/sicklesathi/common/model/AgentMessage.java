package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "agent_messages")
@CompoundIndex(name = "agent_patient_created_idx", def = "{'patientId': 1, 'createdAt': -1}")
public class AgentMessage {
    @Id
    private String id;
    @Indexed
    private String patientId;
    private String askedBy;
    private String question;
    private String answer;
    private List<RiskSnapshot.Citation> citations = new ArrayList<>();
    private String language; // en | mr | hi
    private String sourceMode; // nvidia_nim_rag | grounded_template | template_fallback
    private String disclaimer = "Decision support only. Not a diagnosis or prescription.";
    private boolean noGuidelineMatch;
    @Indexed
    private Instant createdAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getAskedBy() { return askedBy; }
    public void setAskedBy(String askedBy) { this.askedBy = askedBy; }
    public String getQuestion() { return question; }
    public void setQuestion(String question) { this.question = question; }
    public String getAnswer() { return answer; }
    public void setAnswer(String answer) { this.answer = answer; }
    public List<RiskSnapshot.Citation> getCitations() { return citations; }
    public void setCitations(List<RiskSnapshot.Citation> citations) { this.citations = citations; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public String getSourceMode() { return sourceMode; }
    public void setSourceMode(String sourceMode) { this.sourceMode = sourceMode; }
    public String getDisclaimer() { return disclaimer; }
    public void setDisclaimer(String disclaimer) { this.disclaimer = disclaimer; }
    public boolean isNoGuidelineMatch() { return noGuidelineMatch; }
    public void setNoGuidelineMatch(boolean noGuidelineMatch) { this.noGuidelineMatch = noGuidelineMatch; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
