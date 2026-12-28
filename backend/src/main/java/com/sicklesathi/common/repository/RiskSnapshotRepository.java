package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.RiskSnapshot;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface RiskSnapshotRepository extends MongoRepository<RiskSnapshot, String> {
    Optional<RiskSnapshot> findTopByPatientIdOrderByComputedAtDesc(String patientId);
    List<RiskSnapshot> findByPatientIdOrderByComputedAtDesc(String patientId);
}
