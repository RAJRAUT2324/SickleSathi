package com.sicklesathi.platform;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.RulesConfig;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Pure clustering service detecting fever/symptom clusters within rules.json windowHours & radiusKm.
 * Produces illustrative surveillance signals (NOT confirmed outbreaks).
 */
@Service
public class OutbreakDetectionService {

    public record Coords(double lat, double lon) {}

    public record ClusterSignal(
            String id,
            String district,
            List<String> villages,
            String symptomGroup,
            int caseCount,
            int windowHours,
            double radiusKm,
            double centroidLat,
            double centroidLon,
            String severity,
            String ruleNote,
            String disclaimer,
            Instant detectedAt
    ) {}

    private static final Map<String, Coords> VILLAGE_COORDS = Map.ofEntries(
            Map.entry("wardha", new Coords(20.7453, 78.6022)),
            Map.entry("seloo", new Coords(20.8404, 78.7052)),
            Map.entry("hinganghat", new Coords(20.5504, 78.8411)),
            Map.entry("arvi", new Coords(20.9922, 78.2292)),
            Map.entry("deoli", new Coords(20.6659, 78.4775)),
            Map.entry("kamptee", new Coords(21.2211, 79.1936)),
            Map.entry("hingna", new Coords(21.0977, 78.9693)),
            Map.entry("umred", new Coords(20.8534, 79.3227)),
            Map.entry("ramtek", new Coords(21.3948, 79.3266)),
            Map.entry("armori", new Coords(20.4648, 79.9830)),
            Map.entry("chamorshi", new Coords(19.9327, 79.9037)),
            Map.entry("aheri", new Coords(19.4126, 80.0085)),
            Map.entry("warora", new Coords(20.2300, 79.0005)),
            Map.entry("bhadravati", new Coords(20.1059, 79.1180)),
            Map.entry("mul", new Coords(20.0721, 79.6746)),
            Map.entry("chikhaldara", new Coords(21.4106, 77.3185)),
            Map.entry("semadoh", new Coords(21.4910, 77.2690)),
            Map.entry("dharni", new Coords(21.5653, 76.8675)),
            Map.entry("harisal", new Coords(21.5200, 77.1200))
    );

    public List<ClusterSignal> detectClusters(List<PatientEvent> allEvents, Map<String, Patient> patientsById, RulesConfig rules) {
        RulesConfig.OutbreakThreshold ot = rules != null && rules.getOutbreakThreshold() != null
                ? rules.getOutbreakThreshold()
                : new RulesConfig.OutbreakThreshold();
        int minCases = Math.max(2, ot.getMinCases());
        int windowHours = Math.max(12, ot.getWindowHours());
        double radiusKm = Math.max(1.0, ot.getRadiusKm());
        Instant cutoff = Instant.now().minus(windowHours, ChronoUnit.HOURS);

        record CasePoint(PatientEvent ev, Patient p, Coords c, String group) {}
        List<CasePoint> points = new ArrayList<>();
        for (PatientEvent e : allEvents) {
            if (e.getType() == null) continue;
            String t = e.getType().toUpperCase(Locale.ROOT);
            if (!t.equals("FEVER_CASE") && !t.equals("FEVER") && !t.equals("INFECTION")) continue;
            Instant when = e.getEnteredAt() != null ? e.getEnteredAt() : Instant.now();
            if (when.isBefore(cutoff)) continue;
            Patient p = patientsById.get(e.getPatientId());
            if (p == null) continue;
            Coords c = coordsFor(p.getVillage(), p.getDistrict());
            points.add(new CasePoint(e, p, c, t.contains("FEVER") ? "FEVER_CLUSTER" : "INFECTION_CLUSTER"));
        }

        boolean[] visited = new boolean[points.size()];
        List<ClusterSignal> signals = new ArrayList<>();
        for (int i = 0; i < points.size(); i++) {
            if (visited[i]) continue;
            List<CasePoint> cluster = new ArrayList<>();
            Queue<Integer> q = new ArrayDeque<>();
            q.add(i);
            visited[i] = true;
            while (!q.isEmpty()) {
                int cur = q.poll();
                CasePoint cp = points.get(cur);
                cluster.add(cp);
                for (int j = 0; j < points.size(); j++) {
                    if (!visited[j] && points.get(j).group().equals(cp.group())) {
                        if (haversineKm(cp.c().lat(), cp.c().lon(), points.get(j).c().lat(), points.get(j).c().lon()) <= radiusKm) {
                            visited[j] = true;
                            q.add(j);
                        }
                    }
                }
            }

            if (cluster.size() >= minCases) {
                double latSum = 0, lonSum = 0;
                Set<String> villages = new TreeSet<>();
                for (CasePoint cp : cluster) {
                    latSum += cp.c().lat();
                    lonSum += cp.c().lon();
                    if (cp.p().getVillage() != null) villages.add(cp.p().getVillage());
                }
                String dist = cluster.get(0).p().getDistrict() != null ? cluster.get(0).p().getDistrict() : "Unknown";
                String grp = cluster.get(0).group();
                signals.add(new ClusterSignal(
                        "CL-" + dist.substring(0, Math.min(3, dist.length())).toUpperCase(Locale.ROOT) + "-" + signals.size(),
                        dist,
                        new ArrayList<>(villages),
                        grp,
                        cluster.size(),
                        windowHours,
                        radiusKm,
                        latSum / cluster.size(),
                        lonSum / cluster.size(),
                        cluster.size() >= minCases + 2 ? "ELEVATED" : "WATCH",
                        "Rule: >= " + minCases + " similar cases within " + windowHours + "h and " + radiusKm + " km (illustrative)",
                        "Surveillance signal, not a confirmed outbreak",
                        Instant.now()
                ));
            }
        }
        return signals;
    }

    public static Coords coordsFor(String village, String district) {
        if (village != null) {
            Coords c = VILLAGE_COORDS.get(village.trim().toLowerCase(Locale.ROOT));
            if (c != null) return c;
        }
        if (district != null) {
            Coords c = VILLAGE_COORDS.get(district.trim().toLowerCase(Locale.ROOT));
            if (c != null) return c;
        }
        return VILLAGE_COORDS.get("wardha");
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
