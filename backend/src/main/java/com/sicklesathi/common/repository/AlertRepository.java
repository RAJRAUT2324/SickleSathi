package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.AlertRecord;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AlertRepository extends MongoRepository<AlertRecord, String> {
    List<AlertRecord> findAllByOrderByCreatedAtDesc();
    List<AlertRecord> findByStatusOrderBySeverityDescRuleScoreDescCreatedAtDesc(AlertRecord.Status status);
    List<AlertRecord> findByPatientIdOrderByCreatedAtDesc(String patientId);
}
