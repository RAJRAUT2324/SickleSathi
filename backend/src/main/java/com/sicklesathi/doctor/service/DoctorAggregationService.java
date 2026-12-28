package com.sicklesathi.doctor.service;

import static org.springframework.data.mongodb.core.aggregation.Aggregation.*;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.doctor.dto.DoctorDtos.*;
import java.util.*;
import java.util.stream.Collectors;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.ConditionalOperators;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Service;

/**
 * MongoDB Aggregation Pipeline service for Doctor portal analytics.
 * Uses the shared MongoTemplate configured strictly from environment variable MONGODB_URI.
 */
@Service
public class DoctorAggregationService {

    private final MongoTemplate mongoTemplate;

    public DoctorAggregationService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    /**
     * Pipeline 1: Latest risk snapshot per patient grouped by village/district.
     */
    public List<VillageRiskBucketDto> aggregateRiskByVillage(List<Patient> allowedPatients) {
        if (allowedPatients.isEmpty()) return List.of();
        Map<String, Patient> patientById = allowedPatients.stream()
            .collect(Collectors.toMap(Patient::getId, p -> p, (a, b) -> a));

        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(patientById.keySet())),
            sort(Sort.Direction.DESC, "computedAt"),
            group("patientId").first("level").as("level")
        );

        List<Document> latest = mongoTemplate.aggregate(agg, "risk_snapshots", Document.class).getMappedResults();
        Map<String, String> levelByPatient = new HashMap<>();
        for (Document doc : latest) {
            levelByPatient.put(String.valueOf(doc.get("_id")), doc.getString("level"));
        }

        Map<String, long[]> buckets = new TreeMap<>();
        Map<String, String[]> meta = new HashMap<>();
        for (Patient p : allowedPatients) {
            String village = p.getVillage() != null ? p.getVillage() : "Unknown";
            String district = p.getDistrict() != null ? p.getDistrict() : "Unknown";
            String phc = DoctorAnalyticsCalculator.resolvePhcForVillage(village, district);
            String key = village + "|" + phc + "|" + district;
            buckets.computeIfAbsent(key, k -> new long[4]);
            meta.putIfAbsent(key, new String[]{village, phc, district});

            String level = levelByPatient.getOrDefault(p.getId(), "LOW");
            switch (level != null ? level : "LOW") {
                case "MODERATE" -> buckets.get(key)[1]++;
                case "HIGH" -> buckets.get(key)[2]++;
                case "RED_FLAG" -> buckets.get(key)[3]++;
                default -> buckets.get(key)[0]++;
            }
        }

        List<VillageRiskBucketDto> result = new ArrayList<>();
        for (Map.Entry<String, long[]> entry : buckets.entrySet()) {
            String[] m = meta.get(entry.getKey());
            long[] b = entry.getValue();
            result.add(new VillageRiskBucketDto(m[0], m[1], m[2], b[0], b[1], b[2], b[3]));
        }
        return result;
    }

    /**
     * Pipeline 2: Referral status counts and escalated total.
     */
    public ReferralStatsDto aggregateReferralStats(Set<String> allowedPatientIds) {
        if (allowedPatientIds.isEmpty()) {
            return new ReferralStatsDto(0, 0, 0, 0, 0, 0, 0);
        }
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)),
            group("status")
                .count().as("count")
                .sum(ConditionalOperators.when(Criteria.where("escalated").is(true)).then(1).otherwise(0))
                .as("escalatedCount")
        );

        List<Document> results = mongoTemplate.aggregate(agg, "referrals", Document.class).getMappedResults();
        long referred = 0, reached = 0, admitted = 0, discharged = 0, escalated = 0;
        for (Document doc : results) {
            String status = doc.getString("_id");
            long count = ((Number) doc.getOrDefault("count", 0)).longValue();
            escalated += ((Number) doc.getOrDefault("escalatedCount", 0)).longValue();
            switch (status != null ? status : "") {
                case "REFERRED" -> referred = count;
                case "REACHED" -> reached = count;
                case "ADMITTED" -> admitted = count;
                case "DISCHARGED" -> discharged = count;
                default -> {}
            }
        }
        long total = referred + reached + admitted + discharged;
        int completionRate = total > 0 ? (int) Math.round((discharged * 100.0) / total) : 0;
        return new ReferralStatsDto(total, referred, reached, admitted, discharged, escalated, completionRate);
    }

    /**
     * Pipeline 3: Missed-dose reasons (forgot vs stockout) to highlight PHC supply gaps.
     */
    public List<MissedDoseReasonStatDto> aggregateMissedDoseReasons(Set<String> allowedPatientIds) {
        if (allowedPatientIds.isEmpty()) {
            return List.of(new MissedDoseReasonStatDto("forgot", 0, 0), new MissedDoseReasonStatDto("stockout", 0, 0));
        }
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)
                .and("type").is("missed_dose")
                .and("missedDoseReason").in("forgot", "stockout")),
            group("missedDoseReason").count().as("count")
        );

        List<Document> results = mongoTemplate.aggregate(agg, "events", Document.class).getMappedResults();
        long forgot = 0, stockout = 0;
        for (Document doc : results) {
            String reason = doc.getString("_id");
            long count = ((Number) doc.getOrDefault("count", 0)).longValue();
            if ("forgot".equalsIgnoreCase(reason)) forgot = count;
            else if ("stockout".equalsIgnoreCase(reason)) stockout = count;
        }
        long total = forgot + stockout;
        return List.of(
            new MissedDoseReasonStatDto("forgot", forgot, total > 0 ? (int) Math.round((forgot * 100.0) / total) : 0),
            new MissedDoseReasonStatDto("stockout", stockout, total > 0 ? (int) Math.round((stockout * 100.0) / total) : 0)
        );
    }
}
