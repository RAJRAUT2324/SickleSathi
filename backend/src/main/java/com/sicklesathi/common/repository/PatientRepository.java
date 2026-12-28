package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Patient;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface PatientRepository extends MongoRepository<Patient, String> {
    Optional<Patient> findBySyntheticId(String syntheticId);
    List<Patient> findByVillageIgnoreCase(String village);
    List<Patient> findByDistrictIgnoreCase(String district);
    List<Patient> findByHouseholdId(String householdId);
    List<Patient> findByAssignedAsha(String assignedAsha);
}
