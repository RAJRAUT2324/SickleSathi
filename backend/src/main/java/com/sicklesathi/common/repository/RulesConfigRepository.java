package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.RulesConfig;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

public interface RulesConfigRepository extends MongoRepository<RulesConfig, String> {
    Optional<RulesConfig> findTopByOrderByUpdatedAtDesc();
}
