package com.sicklesathi.common.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sicklesathi.common.model.RulesConfig;
import com.sicklesathi.common.repository.RulesConfigRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;

@Service
public class RulesLoader {
    private static final Logger log = LoggerFactory.getLogger(RulesLoader.class);

    private final ObjectMapper objectMapper;
    private final RulesConfigRepository rulesConfigRepository;
    private final String rulesPath;

    public RulesLoader(
            ObjectMapper objectMapper,
            RulesConfigRepository rulesConfigRepository,
            @Value("${sicklesathi.rules.path:../docs/rules.json}") String rulesPath
    ) {
        this.objectMapper = objectMapper;
        this.rulesConfigRepository = rulesConfigRepository;
        this.rulesPath = rulesPath;
    }

    public RulesConfig getActiveRules() {
        Optional<RulesConfig> dbRules = rulesConfigRepository.findTopByOrderByUpdatedAtDesc();
        if (dbRules.isPresent()) {
            return dbRules.get();
        }
        return loadFromSource();
    }

    public RulesConfig ensureRulesInDatabase() {
        Optional<RulesConfig> existing = rulesConfigRepository.findTopByOrderByUpdatedAtDesc();
        if (existing.isPresent()) {
            return existing.get();
        }
        RulesConfig loaded = loadFromSource();
        loaded.setUpdatedBy("system-seed");
        loaded.setUpdatedAt(Instant.now());
        return rulesConfigRepository.save(loaded);
    }

    public RulesConfig loadFromSource() {
        try {
            Path path = Path.of(rulesPath);
            if (Files.exists(path)) {
                log.info("Loading rules from {}", path.toAbsolutePath());
                return objectMapper.readValue(Files.readAllBytes(path), RulesConfig.class);
            }
            ClassPathResource resource = new ClassPathResource("rules.json");
            try (InputStream is = resource.getInputStream()) {
                log.info("Loading rules from classpath rules.json");
                return objectMapper.readValue(is, RulesConfig.class);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to load rules.json from " + rulesPath + " or classpath", ex);
        }
    }
}
