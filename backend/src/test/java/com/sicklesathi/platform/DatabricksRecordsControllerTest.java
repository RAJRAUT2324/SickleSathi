package com.sicklesathi.platform;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class DatabricksRecordsControllerTest {

    @TempDir
    Path tempDir;

    @Test
    void returnsUnconfiguredEmptySnapshotWhenEnvAndFileMissing() {
        DatabricksRecordsController controller = new DatabricksRecordsController(
                null,
                new ObjectMapper(),
                "",
                "",
                tempDir.resolve("missing.json").toString()
        );

        DatabricksRecordsController.DatabricksRecordsResponse res = controller.getDatabricksRecords();
        assertFalse(res.configured());
        assertTrue(res.rows().isEmpty());
        assertEquals("Offline sidecar snapshot not synced yet", res.note());
    }

    @Test
    void readsDeidentifiedAggregateRowsFromJsonFileAndStripsExtraFields() throws Exception {
        Path file = tempDir.resolve("summary.json");
        Files.writeString(file, """
                {
                  "lastSyncedAt": "2026-12-30T10:00:00Z",
                  "rows": [
                    {
                      "district": "Wardha",
                      "village": "Seloo",
                      "temp_bucket": "35-40C",
                      "humidity_bucket": "40-60%",
                      "patients_total": 18,
                      "red_flag_count": 3,
                      "red_flag_rate_pct": 16.7,
                      "avg_prior_crises_12m": 1.4,
                      "name": "SHOULD_BE_STRIPPED"
                    }
                  ]
                }
                """);

        DatabricksRecordsController controller = new DatabricksRecordsController(
                null,
                new ObjectMapper(),
                "https://example.databricks.com",
                "wh-123",
                file.toString()
        );

        DatabricksRecordsController.DatabricksRecordsResponse res = controller.getDatabricksRecords();
        assertTrue(res.configured());
        assertEquals("2026-12-30T10:00:00Z", res.lastSyncedAt());
        assertEquals(1, res.rows().size());
        assertEquals("Wardha", res.rows().get(0).get("district"));
        assertEquals("Seloo", res.rows().get(0).get("village"));
        assertEquals(18, res.rows().get(0).get("patients_total"));
        assertFalse(res.rows().get(0).containsKey("name"));
    }
}
