package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.AgentMessage;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AgentMessageRepository extends MongoRepository<AgentMessage, String> {
    List<AgentMessage> findTop30ByPatientIdOrderByCreatedAtDesc(String patientId);
}
