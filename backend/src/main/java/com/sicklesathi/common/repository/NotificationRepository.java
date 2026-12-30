package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Notification;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface NotificationRepository extends MongoRepository<Notification, String> {
    List<Notification> findByUserIdOrderByCreatedAtDesc(String userId);
    List<Notification> findAllByOrderByCreatedAtDesc();
    List<Notification> findByPatientIdOrderByCreatedAtDesc(String patientId);
}
