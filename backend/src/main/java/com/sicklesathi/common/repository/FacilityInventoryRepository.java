package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.FacilityInventory;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface FacilityInventoryRepository extends MongoRepository<FacilityInventory, String> {
    List<FacilityInventory> findByFacilityId(String facilityId);
    List<FacilityInventory> findByItemNameIgnoreCaseAndQuantityGreaterThan(String itemName, int minQty);
    Optional<FacilityInventory> findByFacilityIdAndItemNameIgnoreCase(String facilityId, String itemName);
}
