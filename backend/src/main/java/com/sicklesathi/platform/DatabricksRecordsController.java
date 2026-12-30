package com.sicklesathi.platform;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

/**
 * Additive read-only admin endpoint for de-identified Databricks climate sidecar aggregates.
 * Does not touch any triage, rule-engine, ML, weather, voice, or Aarogya Pass logic.
 */
@RestController
@RequestMapping("/api/admin")
public class DatabricksRecordsController {

    static final String COLLECTION_NAME = "databricks_climate_summary";
    static final String NOT_SYNCED_NOTE = "Offline sidecar snapshot not synced yet";

    private static final List<String> ALLOWED_FIELDS = List.of(
            "district",
            "village",
            "temp_bucket",
            "humidity_bucket",
            "patients_total",
            "red_flag_count",
            "red_flag_rate_pct",
            "avg_prior_crises_12m"
    );

    private final MongoTemplate mongoTemplate;
    private final ObjectMapper objectMapper;
    private final String databricksHost;
    private final String databricksWarehouseId;
    private final String summaryPath;

    public DatabricksRecordsController(
            MongoTemplate mongoTemplate,
            ObjectMapper objectMapper,
            @Value("${DATABRICKS_HOST:}") String databricksHost,
            @Value("${DATABRICKS_WAREHOUSE_ID:}") String databricksWarehouseId,
            @Value("${DATABRICKS_SUMMARY_PATH:analytics/databricks/summary.json}") String summaryPath
    ) {
        this.mongoTemplate = mongoTemplate;
        this.objectMapper = objectMapper;
        this.databricksHost = databricksHost;
        this.databricksWarehouseId = databricksWarehouseId;
        this.summaryPath = summaryPath;
    }

    public record DatabricksRecordsResponse(
            String source,
            String lastSyncedAt,
            List<Map<String, Object>> rows,
            boolean configured,
            String note
    ) {}

    @GetMapping("/databricks-records")
    @PreAuthorize("hasRole('ADMIN')")
    public DatabricksRecordsResponse getDatabricksRecords() {
        boolean configured = isNonBlank(databricksHost) && isNonBlank(databricksWarehouseId);

        // 1. Prefer MongoDB sidecar collection if present and populated
        DatabricksRecordsResponse fromMongo = tryReadFromMongo(configured);
        if (fromMongo != null) {
            return fromMongo;
        }

        // 2. Fallback to exported JSON snapshot file
        DatabricksRecordsResponse fromFile = tryReadFromFile(configured);
        if (fromFile != null) {
            return fromFile;
        }

        return new DatabricksRecordsResponse(
                "none",
                null,
                List.of(),
                false,
                NOT_SYNCED_NOTE
        );
    }

    private DatabricksRecordsResponse tryReadFromMongo(boolean configured) {
        if (mongoTemplate == null) {
            return null;
        }
        try {
            if (!mongoTemplate.collectionExists(COLLECTION_NAME)) {
                return null;
            }
            List<Document> docs = mongoTemplate.findAll(Document.class, COLLECTION_NAME);
            if (docs.isEmpty()) {
                return null;
            }
            List<Map<String, Object>> rows = new ArrayList<>();
            String lastSyncedAt = null;
            for (Document doc : docs) {
                rows.add(extractAggregateRow(doc));
                Object synced = doc.get("lastSyncedAt");
                if (synced == null) synced = doc.get("synced_at");
                if (synced != null) {
                    String candidate = String.valueOf(synced);
                    if (lastSyncedAt == null || candidate.compareTo(lastSyncedAt) > 0) {
                        lastSyncedAt = candidate;
                    }
                }
            }
            return new DatabricksRecordsResponse(
                    "mongodb:" + COLLECTION_NAME,
                    lastSyncedAt,
                    rows,
                    configured,
                    configured ? null : NOT_SYNCED_NOTE
            );
        } catch (Exception ignored) {
            return null;
        }
    }

    private DatabricksRecordsResponse tryReadFromFile(boolean configured) {
        Path resolved = resolveSummaryFile();
        if (resolved == null) {
            return null;
        }
        try {
            String raw = Files.readString(resolved);
            if (raw.isBlank()) {
                return null;
            }
            String fileModifiedAt = Files.getLastModifiedTime(resolved).toInstant().toString();
            String trimmed = raw.trim();
            List<Map<String, Object>> rows = new ArrayList<>();
            String lastSyncedAt = fileModifiedAt;

            if (trimmed.startsWith("[")) {
                List<Map<String, Object>> parsed = objectMapper.readValue(trimmed, new TypeReference<>() {});
                for (Map<String, Object> item : parsed) {
                    rows.add(extractAggregateRow(item));
                }
            } else {
                Map<String, Object> wrapper = objectMapper.readValue(trimmed, new TypeReference<>() {});
                Object synced = wrapper.get("lastSyncedAt");
                if (synced == null) synced = wrapper.get("generated_at");
                if (synced != null) lastSyncedAt = String.valueOf(synced);

                Object rawRows = wrapper.get("rows");
                if (rawRows instanceof List<?> list) {
                    for (Object entry : list) {
                        if (entry instanceof Map<?, ?> map) {
                            Map<String, Object> typed = new LinkedHashMap<>();
                            map.forEach((k, v) -> typed.put(String.valueOf(k), v));
                            rows.add(extractAggregateRow(typed));
                        }
                    }
                }
            }

            if (rows.isEmpty()) {
                return null;
            }
            return new DatabricksRecordsResponse(
                    "file:analytics/databricks/summary.json",
                    lastSyncedAt != null ? lastSyncedAt : Instant.now().toString(),
                    rows,
                    configured,
                    configured ? null : NOT_SYNCED_NOTE
            );
        } catch (Exception ignored) {
            return null;
        }
    }

    private Path resolveSummaryFile() {
        List<Path> candidates = List.of(
                Path.of(summaryPath),
                Path.of("analytics/databricks/summary.json"),
                Path.of("../analytics/databricks/summary.json")
        );
        for (Path p : candidates) {
            if (Files.isRegularFile(p)) {
                return p;
            }
        }
        return null;
    }

    private Map<String, Object> extractAggregateRow(Map<String, Object> raw) {
        Map<String, Object> clean = new LinkedHashMap<>();
        for (String field : ALLOWED_FIELDS) {
            clean.put(field, raw.get(field));
        }
        return clean;
    }

    private boolean isNonBlank(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
