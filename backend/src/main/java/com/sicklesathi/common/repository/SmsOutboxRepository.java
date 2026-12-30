package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.SmsOutboxEntry;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface SmsOutboxRepository extends MongoRepository<SmsOutboxEntry, String> {
    List<SmsOutboxEntry> findAllByOrderByCreatedAtDesc();
}
