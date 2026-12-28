package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Consent;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface ConsentRepository extends MongoRepository<Consent, String> {
    List<Consent> findByPatientIdOrderByGrantedAtDesc(String patientId);
    Optional<Consent> findTopByPatientIdAndPurposeOrderByGrantedAtDesc(String patientId, String purpose);
}
