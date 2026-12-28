package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.TaskItem;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends MongoRepository<TaskItem, String> {
    List<TaskItem> findByPatientIdOrderByDueDateAsc(String patientId);
    List<TaskItem> findByAssignedToOrderByDueDateAsc(String assignedTo);
    List<TaskItem> findByStatusOrderByDueDateAsc(TaskItem.Status status);
    Optional<TaskItem> findFirstByPatientIdAndTypeAndStatusIn(String patientId, String type, List<TaskItem.Status> statuses);
    Optional<TaskItem> findByReferralId(String referralId);
}
