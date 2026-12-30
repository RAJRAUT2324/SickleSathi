package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Facility;
import org.springframework.data.geo.Distance;
import org.springframework.data.geo.Point;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface FacilityRepository extends MongoRepository<Facility, String> {
    Optional<Facility> findByCode(String code);
    List<Facility> findByDistrictIgnoreCase(String district);
    List<Facility> findByLocationNear(Point point, Distance distance);
}
