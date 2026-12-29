package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.DeviceSession;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface DeviceSessionRepository extends MongoRepository<DeviceSession, String> {
    Optional<DeviceSession> findByUserIdAndDeviceId(String userId, String deviceId);
    List<DeviceSession> findAllByOrderByLastSeenDesc();
}
