package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.IncentiveRate;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface IncentiveRateRepository extends MongoRepository<IncentiveRate, String> {
    Optional<IncentiveRate> findByActivityType(String activityType);
}
