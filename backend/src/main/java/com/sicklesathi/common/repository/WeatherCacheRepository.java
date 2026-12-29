package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.WeatherCacheEntry;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface WeatherCacheRepository extends MongoRepository<WeatherCacheEntry, String> {
}
