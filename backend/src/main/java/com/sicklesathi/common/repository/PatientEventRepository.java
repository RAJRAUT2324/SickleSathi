package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.PatientEvent;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PatientEventRepository extends MongoRepository<PatientEvent, String> {
    List<PatientEvent> findByPatientIdOrderByEventDateDescEnteredAtDesc(String patientId);
    List<PatientEvent> findByPatientIdAndEventDateGreaterThanEqualOrderByEventDateDesc(String patientId, LocalDate fromDate);
    Optional<PatientEvent> findByClientEventId(String clientEventId);
    boolean existsByClientEventId(String clientEventId);
}
