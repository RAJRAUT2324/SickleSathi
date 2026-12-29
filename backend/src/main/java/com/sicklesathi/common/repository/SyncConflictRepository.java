package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.SyncConflict;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface SyncConflictRepository extends MongoRepository<SyncConflict, String> {
    List<SyncConflict> findByResolutionOrderByCreatedAtDesc(SyncConflict.Resolution resolution);
    List<SyncConflict> findAllByOrderByCreatedAtDesc();
}
