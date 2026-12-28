package com.sicklesathi.common.service;

import com.sicklesathi.common.model.AuditLog;
import com.sicklesathi.common.repository.AuditLogRepository;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void log(String userId, String action, String entity, String entityId, String details) {
        auditLogRepository.save(new AuditLog(userId, action, entity, entityId, details));
    }
}
