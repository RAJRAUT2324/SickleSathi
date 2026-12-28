package com.sicklesathi.doctor.service;

import static org.springframework.data.mongodb.core.aggregation.Aggregation.*;

import com.sicklesathi.doctor.dto.DoctorDtos.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Service;

/**
 * MongoDB Aggregation Pipeline service for Doctor portal analytics.
 * Uses the shared MongoTemplate configured strictly from environment variable MONGODB_URI.
 * (No connection strings or credentials are ever hardcoded in this package.)
 */
@Service
public class DoctorAggregationService {

    private final MongoTemplate mongoTemplate;

    public DoctorAggregationService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    /**
     * Pipeline 1: Risk level counts grouped by village.
     * Collections: risk_snapshots joined with patients on patientId.
     */
    public List<VillageRiskBucketDto> aggregateRiskByVillage(Set<String> allowedPatientIds) {
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)),
            sort(Sort.Direction.DESC, "computedAt"),
            group("patientId").first("level").as("level"),
            lookup("patients", "_id", "_id", "patient"),
            unwind("patient"),
            group("patient.village", "patient.phc", "patient.district", "level").count().as("count")
        );

        AggregationResults<Document> raw =
            mongoTemplate.aggregate(agg, "risk_snapshots", Document.class);

        Map<String, long[]> buckets = new TreeMap<>();
        Map<String, String[]> meta = new HashMap<>();

        for (Document doc : raw.getMappedResults()) {
            Document id = doc.get("_id", Document.class);
            if (id == null) continue;
            String village = id.getString("village");
            String phc = id.getString("phc");
            String district = id.getString("district");
            String level = id.getString("level");
            long count = ((Number) doc.getOrDefault("count", 0)).longValue();

            String key = village + "|" + phc + "|" + district;
            buckets.computeIfAbsent(key, k -> new long[4]);
            meta.putIfAbsent(key, new String[]{village, phc, district});

            switch (level != null ? level : "LOW") {
                case "MODERATE" -> buckets.get(key)[1] += count;
                case "HIGH" -> buckets.get(key)[2] += count;
                case "RED_FLAG" -> buckets.get(key)[3] += count;
                default -> buckets.get(key)[0] += count;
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
     * Pipeline 2: Overdue and escalated tasks over the last 12 ISO weeks.
     * Collection: tasks.
     */
    public List<Document> aggregateOverdueTasksByWeek(Set<String> allowedPatientIds, Instant now) {
        Instant twelveWeeksAgo = now.minus(84, ChronoUnit.DAYS);
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)
                .and("status").in("OPEN", "ESCALATED")
                .and("dueDate").gte(twelveWeeksAgo).lte(now)),
            project("status")
                .andExpression("{$dateToString: {format: '%G-W%V', date: '$dueDate'}}").as("isoWeek"),
            group("isoWeek", "status").count().as("count"),
            sort(Sort.Direction.ASC, "_id.isoWeek")
        );
        return mongoTemplate.aggregate(agg, "tasks", Document.class).getMappedResults();
    }

    /**
     * Pipeline 3: Referral status counts and escalated total.
     * Collection: referrals.
     */
    public ReferralStatsDto aggregateReferralStats(Set<String> allowedPatientIds) {
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)),
            group("status")
                .count().as("count")
                .sum(org.springframework.data.mongodb.core.aggregation.ConditionalOperators
                    .when(Criteria.where("escalated").is(true)).then(1).otherwise(0))
                .as("escalatedCount")
        );

        List<Document> results =
            mongoTemplate.aggregate(agg, "referrals", Document.class).getMappedResults();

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
                default -> { }
            }
        }
        long total = referred + reached + admitted + discharged;
        int completionRate = total > 0 ? (int) Math.round((discharged * 100.0) / total) : 0;
        return new ReferralStatsDto(total, referred, reached, admitted, discharged, escalated, completionRate);
    }

    /**
     * Pipeline 4: Missed-dose reasons (forgot vs stockout) to highlight PHC supply gaps.
     * Collection: events.
     */
    public List<MissedDoseReasonStatDto> aggregateMissedDoseReasons(Set<String> allowedPatientIds) {
        Aggregation agg = newAggregation(
            match(Criteria.where("patientId").in(allowedPatientIds)
                .and("type").is("missed_dose")
                .and("missedDoseReason").in("forgot", "stockout")),
            group("missedDoseReason").count().as("count")
        );

        List<Document> results =
            mongoTemplate.aggregate(agg, "events", Document.class).getMappedResults();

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
