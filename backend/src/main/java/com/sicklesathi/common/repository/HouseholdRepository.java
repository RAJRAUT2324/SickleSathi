package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Household;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface HouseholdRepository extends MongoRepository<Household, String> {
    List<Household> findByVillageIgnoreCase(String village);
}
