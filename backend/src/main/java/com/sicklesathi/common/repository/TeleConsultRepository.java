package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.TeleConsult;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface TeleConsultRepository extends MongoRepository<TeleConsult, String> {
    List<TeleConsult> findAllByOrderByCreatedAtDesc();
    List<TeleConsult> findByStatusOrderByCreatedAtDesc(TeleConsult.Status status);
    List<TeleConsult> findByPatientIdOrderByCreatedAtDesc(String patientId);
}
