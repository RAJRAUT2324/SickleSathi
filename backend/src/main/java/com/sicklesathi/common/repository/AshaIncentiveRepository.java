package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.AshaIncentive;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AshaIncentiveRepository extends MongoRepository<AshaIncentive, String> {
    List<AshaIncentive> findByAshaIdOrderByCreatedAtDesc(String ashaId);
    List<AshaIncentive> findAllByOrderByCreatedAtDesc();
}
