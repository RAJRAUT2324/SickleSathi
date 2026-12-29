package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "sync_conflicts")
public class SyncConflict {
    public enum Resolution { AUTO, PENDING_REVIEW, RESOLVED }

    @Id
    private String id;
    private String entity; // patients
    @Indexed
    private String entityId;
    private String field;
    private Object serverValue;
    private Object clientValue;
    @Indexed
    private Resolution resolution = Resolution.PENDING_REVIEW;
    @Indexed
    private Instant createdAt;
    private Instant resolvedAt;
    private String resolvedBy;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getEntity() { return entity; }
    public void setEntity(String entity) { this.entity = entity; }
    public String getEntityId() { return entityId; }
    public void setEntityId(String entityId) { this.entityId = entityId; }
    public String getField() { return field; }
    public void setField(String field) { this.field = field; }
    public Object getServerValue() { return serverValue; }
    public void setServerValue(Object serverValue) { this.serverValue = serverValue; }
    public Object getClientValue() { return clientValue; }
    public void setClientValue(Object clientValue) { this.clientValue = clientValue; }
    public Resolution getResolution() { return resolution; }
    public void setResolution(Resolution resolution) { this.resolution = resolution; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
    public String getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(String resolvedBy) { this.resolvedBy = resolvedBy; }
}
