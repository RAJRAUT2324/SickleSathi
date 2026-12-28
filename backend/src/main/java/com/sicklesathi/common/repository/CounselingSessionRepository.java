package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.CounselingSession;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface CounselingSessionRepository extends MongoRepository<CounselingSession, String> {
    List<CounselingSession> findAllByOrderByCreatedAtDesc();
}
