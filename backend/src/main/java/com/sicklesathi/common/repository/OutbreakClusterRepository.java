package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.OutbreakCluster;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OutbreakClusterRepository extends MongoRepository<OutbreakCluster, String> {
    List<OutbreakCluster> findAllByOrderByDetectedAtDesc();
}
