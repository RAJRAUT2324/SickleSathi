package com.sicklesathi.asha.service;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.NameNormalizer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Additive v3 seeder: runs AFTER SeedDataService.
 * Adds Amravati (Melghat) cohort, 12 facilities with GeoJSON 2dsphere coordinates,
 * inventory with deliberate stock-outs, incentive rates/activity, fever outbreak cluster,
 * sample alerts, and tele-consults.
 */
@Component
@Order(20)
public class PlatformV3SeedRunner implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(PlatformV3SeedRunner.class);

    private final boolean seedEnabled;
    private final FacilityRepository facilityRepository;
    private final FacilityInventoryRepository inventoryRepository;
    private final IncentiveRateRepository incentiveRateRepository;
    private final AshaIncentiveRepository incentiveRepository;
    private final PatientRepository patientRepository;
    private final HouseholdRepository householdRepository;
    private final PatientEventRepository eventRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final AlertRepository alertRepository;
    private final TeleConsultRepository teleConsultRepository;
    private final ConsentRepository consentRepository;
    private final DeviceSessionRepository deviceSessionRepository;

    public PlatformV3SeedRunner(
            @Value("${sicklesathi.seed.enabled:false}") boolean seedEnabled,
            FacilityRepository facilityRepository,
            FacilityInventoryRepository inventoryRepository,
            IncentiveRateRepository incentiveRateRepository,
            AshaIncentiveRepository incentiveRepository,
            PatientRepository patientRepository,
            HouseholdRepository householdRepository,
            PatientEventRepository eventRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            AlertRepository alertRepository,
            TeleConsultRepository teleConsultRepository,
            ConsentRepository consentRepository,
            DeviceSessionRepository deviceSessionRepository
    ) {
        this.seedEnabled = seedEnabled;
        this.facilityRepository = facilityRepository;
        this.inventoryRepository = inventoryRepository;
        this.incentiveRateRepository = incentiveRateRepository;
        this.incentiveRepository = incentiveRepository;
        this.patientRepository = patientRepository;
        this.householdRepository = householdRepository;
        this.eventRepository = eventRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.alertRepository = alertRepository;
        this.teleConsultRepository = teleConsultRepository;
        this.consentRepository = consentRepository;
        this.deviceSessionRepository = deviceSessionRepository;
    }

    @Override
    public void run(String... args) {
        if (!seedEnabled) return;
        try {
            seedFacilitiesAndInventory();
            seedIncentiveRates();
            enrichExistingPatients();
            seedMelghatCohortAndCluster();
            seedSampleAlertsAndConsults();
            seedDeviceSession();
        } catch (Exception ex) {
            log.warn("v3 additive seed skipped/warned: {}", ex.getMessage());
        }
    }

    private void seedFacilitiesAndInventory() {
        if (facilityRepository.count() > 0) return;
        List<Facility> facilities = List.of(
                makeFacility("FAC-WRD-DH", "Wardha District Hospital", Facility.Type.DISTRICT_HOSPITAL, "Wardha", "Wardha", "07152-240100", 78.6022, 20.7453),
                makeFacility("FAC-WRD-PHC", "Wardha Rural PHC", Facility.Type.PHC, "Wardha", "Wardha", "07152-240108", 78.6105, 20.7521),
                makeFacility("FAC-SEL-PHC", "Seloo PHC", Facility.Type.PHC, "Seloo", "Wardha", "07152-260108", 78.7052, 20.8404),
                makeFacility("FAC-HNG-RH", "Hinganghat Rural Hospital", Facility.Type.RURAL_HOSPITAL, "Hinganghat", "Wardha", "07153-244108", 78.8411, 20.5504),
                makeFacility("FAC-NGP-PHC", "Kamptee PHC", Facility.Type.PHC, "Kamptee", "Nagpur rural", "07109-288108", 79.1936, 21.2211),
                makeFacility("FAC-UMR-RH", "Umred Rural Hospital", Facility.Type.RURAL_HOSPITAL, "Umred", "Nagpur rural", "07116-242108", 79.3227, 20.8534),
                makeFacility("FAC-GAD-DH", "Gadchiroli District Hospital", Facility.Type.DISTRICT_HOSPITAL, "Gadchiroli", "Gadchiroli", "07132-222100", 80.0005, 20.1809),
                makeFacility("FAC-ARM-PHC", "Armori PHC", Facility.Type.PHC, "Armori", "Gadchiroli", "07137-266108", 79.9830, 20.4648),
                makeFacility("FAC-CHN-DH", "Chandrapur District Hospital", Facility.Type.DISTRICT_HOSPITAL, "Chandrapur", "Chandrapur", "07172-252100", 79.2961, 19.9615),
                makeFacility("FAC-AMR-CHK", "Chikhaldara PHC (Melghat)", Facility.Type.PHC, "Chikhaldara", "Amravati", "07220-230108", 77.3185, 21.4106),
                makeFacility("FAC-AMR-DHR", "Dharni Sub-District Hospital", Facility.Type.RURAL_HOSPITAL, "Dharni", "Amravati", "07226-224108", 76.8675, 21.5653),
                makeFacility("FAC-AMR-SMD", "Semadoh Sub-Center", Facility.Type.SUB_CENTER, "Chikhaldara", "Amravati", "07220-230199", 77.2690, 21.4910)
        );
        List<Facility> saved = facilityRepository.saveAll(facilities);

        String[][] items = {
                {"Hydroxyurea", "strips", "40", "120"},
                {"Folic acid", "strips", "60", "200"},
                {"Penicillin prophylaxis", "strips", "30", "90"},
                {"ORS packets", "packets", "100", "350"},
                {"Oxygen cylinders", "cylinders", "8", "16"},
                {"Blood O-", "units", "2", "5"},
                {"Blood O+", "units", "5", "10"},
                {"Blood A+", "units", "4", "8"},
                {"Blood B+", "units", "4", "8"},
                {"Blood AB+", "units", "2", "4"}
        };
        List<FacilityInventory> invList = new ArrayList<>();
        for (int i = 0; i < saved.size(); i++) {
            Facility f = saved.get(i);
            for (int j = 0; j < items.length; j++) {
                String[] it = items[j];
                int threshold = Integer.parseInt(it[2]);
                int baseQty = Integer.parseInt(it[3]);
                // Deliberate SCD stock-outs for routing demos
                int qty = baseQty;
                if (f.getCode().equals("FAC-SEL-PHC") && it[0].equals("Penicillin prophylaxis")) qty = 0;
                if (f.getCode().equals("FAC-AMR-SMD") && it[0].equals("Oxygen cylinders")) qty = 0;
                if (f.getCode().equals("FAC-WRD-PHC") && it[0].equals("Blood O-")) qty = 0;
                if (f.getCode().equals("FAC-AMR-CHK") && it[0].equals("Hydroxyurea")) qty = 15;
                if (i % 4 == 2 && j == 3) qty = 25;

                FacilityInventory inv = new FacilityInventory();
                inv.setFacilityId(f.getId());
                inv.setItemName(it[0]);
                inv.setUnit(it[1]);
                inv.setReorderThreshold(threshold);
                inv.setQuantity(qty);
                inv.setUpdatedAt(Instant.now());
                inv.setUpdatedBy("seed");
                invList.add(inv);
            }
        }
        inventoryRepository.saveAll(invList);
        log.info("Seeded {} facilities and {} inventory items (with deliberate stock-outs).", saved.size(), invList.size());
    }

    private void seedIncentiveRates() {
        if (incentiveRateRepository.count() > 0) return;
        incentiveRateRepository.saveAll(List.of(
                new IncentiveRate("HOME_VISIT", "Routine SCD home follow-up visit (Illustrative)", 100),
                new IncentiveRate("REFERRAL_COMPLETED", "Completed facility referral follow-up (Illustrative)", 300),
                new IncentiveRate("IMMUNIZATION_REMINDER", "Vaccine reminder completed (Illustrative)", 100)
        ));
    }

    private void enrichExistingPatients() {
        String[] bgs = {"O+", "B+", "A+", "AB+", "O-", "B-"};
        List<Patient> all = patientRepository.findAll();
        List<Patient> toSave = new ArrayList<>();
        int idx = 0;
        for (Patient p : all) {
            boolean dirty = false;
            if (p.getBloodGroup() == null) {
                p.setBloodGroup(bgs[idx % bgs.length]);
                dirty = true;
            }
            if (p.getPhoneticKey() == null) {
                p.setPhoneticKey(NameNormalizer.phoneticKey(p.getName()));
                dirty = true;
            }
            if (p.getFamilyUnitId() == null && p.getHouseholdId() != null) {
                p.setFamilyUnitId(p.getHouseholdId());
                dirty = true;
            }
            if (p.getAssignedAshaId() == null) {
                p.setAssignedAshaId(p.getAssignedAsha() != null ? p.getAssignedAsha() : "asha1");
                dirty = true;
            }
            if (p.getAllergies() == null || p.getAllergies().isEmpty()) {
                if (idx % 9 == 0) {
                    p.setAllergies(List.of("Sulfa drugs"));
                    dirty = true;
                }
            }
            if (p.getActiveMedications() == null || p.getActiveMedications().isEmpty()) {
                if (p.isOnHydroxyurea()) {
                    p.setActiveMedications(List.of("Hydroxyurea", "Folic Acid"));
                    dirty = true;
                }
            }
            if (dirty) toSave.add(p);
            idx++;
        }
        if (!toSave.isEmpty()) {
            patientRepository.saveAll(toSave);
        }
    }

    private void seedMelghatCohortAndCluster() {
        if (!patientRepository.findByDistrictIgnoreCase("Amravati").isEmpty()) return;
        LocalDate today = LocalDate.now();
        String[][] melghat = {
                {"SS-MLG-001", "Ramesh Kasdekar", "4", "M", "Chikhaldara", "SS", "11.0", "SAM", "false"},
                {"SS-MLG-002", "Sunita Bethekar", "24", "F", "Chikhaldara", "SS", "0", "NORMAL", "true"},
                {"SS-MLG-003", "Kiran Dhurve", "3", "F", "Semadoh", "SC", "12.0", "MAM", "false"},
                {"SS-MLG-004", "Vijay Mawaskar", "19", "M", "Chikhaldara", "SS", "0", "NORMAL", "false"},
                {"SS-MLG-005", "Gauri Tekam", "2", "F", "Semadoh", "SS", "10.9", "SAM", "false"},
                {"SS-MLG-006", "Mangal Jawarkar", "27", "F", "Dharni", "Sbeta0", "0", "NORMAL", "true"},
                {"SS-MLG-007", "Prakash Korku", "8", "M", "Dharni", "SS", "0", "NORMAL", "false"},
                {"SS-MLG-008", "Anita Uikey", "22", "F", "Harisal", "SS", "0", "NORMAL", "true"},
                {"SS-MLG-009", "Deepak Bhilala", "5", "M", "Chikhaldara", "SC", "12.2", "MAM", "false"},
                {"SS-MLG-010", "Sita Mavaskar", "31", "F", "Chikhaldara", "SS", "0", "NORMAL", "false"}
        };

        Household hh = new Household();
        hh.setHeadName("Melghat Demo Household (Synthetic)");
        hh.setVillage("Chikhaldara");
        hh.setDistrict("Amravati");
        hh = householdRepository.save(hh);

        List<Patient> created = new ArrayList<>();
        for (int i = 0; i < melghat.length; i++) {
            String[] row = melghat[i];
            Patient p = new Patient();
            p.setSyntheticId(row[0]);
            p.setName(row[1]);
            p.setAge(Integer.parseInt(row[2]));
            p.setSex(row[3]);
            p.setVillage(row[4]);
            p.setDistrict("Amravati");
            p.setPhc(row[4].equals("Dharni") ? "Dharni Sub-District Hospital" : "Chikhaldara PHC (Melghat)");
            p.setPhcPhone("07220-230108");
            p.setGenotype(row[5]);
            p.setOnHydroxyurea(i % 2 == 0);
            p.setPregnant(Boolean.parseBoolean(row[8]));
            p.setBloodGroup(i % 3 == 0 ? "O-" : "B+");
            p.setHouseholdId(hh.getId());
            p.setFamilyUnitId(hh.getId());
            p.setPhoneticKey(NameNormalizer.phoneticKey(p.getName()));
            p.setAssignedAsha("asha1");
            p.setAssignedAshaId("asha1");
            p.setLastVisitDate(today.minusDays(i * 4L + 2));
            p.setLastCbcDate(today.minusDays(80));
            p.setPriorCrises12m(i % 3);
            if (p.isOnHydroxyurea()) p.setActiveMedications(List.of("Hydroxyurea", "Folic Acid"));
            if (i == 1) p.setAllergies(List.of("Penicillin"));
            Patient saved = patientRepository.save(p);
            created.add(saved);

            Consent c = new Consent();
            c.setPatientId(saved.getId());
            c.setPurpose("GENETIC_RESULTS");
            c.setGranted(i % 6 != 5);
            c.setGrantedAt(Instant.now());
            c.setRecordedBy("seed");
            consentRepository.save(c);

            // Seed SCD fever event for high-priority demo patients (no outbreak cluster)
            if (i == 0 || i == 2) {
                PatientEvent fever = new PatientEvent();
                fever.setPatientId(saved.getId());
                fever.setType(PatientEvent.TYPE_FEVER);
                fever.setEventDate(today.minusDays(i == 0 ? 1 : 2));
                fever.setEnteredAt(Instant.now().minus(6L + i * 2L, ChronoUnit.HOURS));
                fever.setSeverity(7);
                fever.setFeverDays(2);
                fever.setMaxTempC(38.7);
                fever.setRecordedBy("asha1");
                fever.setNotes("Acute fever reported during SCD home visit (synthetic demo).");
                fever.setDetails(Map.of("tempC", 38.7, "spo2", 95));
                eventRepository.save(fever);
            }

            // Snapshot for each cohort patient (SCD pathway only)
            RiskSnapshot rs = new RiskSnapshot();
            rs.setPatientId(saved.getId());
            rs.setRulesVersion("3.0.0");
            rs.setComputedAt(Instant.now());
            if (i == 0 || i == 1) {
                rs.setLevel(RiskSnapshot.Level.RED_FLAG);
                rs.setScore(0);
                rs.setRedFlagMessage("Refer Immediately");
                rs.setRedFlagReasons(i == 0 ? List.of("Any fever or infection") : List.of("Chest pain or breathlessness"));
                rs.setSummaryReason(rs.getRedFlagMessage() + ": " + String.join("; ", rs.getRedFlagReasons()));
            } else if (i == 2 || i == 4) {
                rs.setLevel(RiskSnapshot.Level.HIGH);
                rs.setScore(7);
                rs.setSummaryReason("Recent pain and missed hydroxyurea doses");
            } else {
                rs.setLevel(RiskSnapshot.Level.LOW);
                rs.setScore(2);
                rs.setSummaryReason("Routine SCD follow-up");
            }
            riskSnapshotRepository.save(rs);
        }

        // Seed ASHA incentive ledger entries for current month
        String ym = YearMonth.now().toString();
        if (incentiveRepository.count() == 0) {
            List<AshaIncentive> incs = new ArrayList<>();
            for (int k = 0; k < Math.min(5, created.size()); k++) {
                AshaIncentive ai = new AshaIncentive();
                ai.setAshaId("asha1");
                ai.setMonthYear(ym);
                ai.setActivityType(k == 0 ? "REFERRAL_COMPLETED" : "HOME_VISIT");
                ai.setPatientId(created.get(k).getId());
                ai.setAmountInr(k == 0 ? 300 : 100);
                ai.setStatus(k < 2 ? AshaIncentive.Status.APPROVED : AshaIncentive.Status.PENDING);
                ai.setRateLabel("Illustrative rate");
                ai.setCreatedAt(Instant.now().minus(k, ChronoUnit.DAYS));
                incs.add(ai);
            }
            incentiveRepository.saveAll(incs);
        }
        log.info("Seeded Amravati/Melghat SCD cohort ({} patients) and sample incentives.", created.size());
    }

    private void seedSampleAlertsAndConsults() {
        List<Patient> melghat = patientRepository.findByDistrictIgnoreCase("Amravati");
        if (melghat.isEmpty()) return;
        Facility chk = facilityRepository.findByCode("FAC-AMR-CHK").orElse(null);

        if (alertRepository.count() == 0) {
            AlertRecord a1 = new AlertRecord();
            a1.setPatientId(melghat.get(0).getId());
            a1.setSeverity(AlertRecord.Severity.RED);
            a1.setRuleScore(9);
            a1.setPathway("sickle_cell");
            a1.setReasons(List.of("Fever 2 days in SCD patient"));
            a1.setChannel(AlertRecord.Channel.SMS_FALLBACK);
            a1.setSmsPayload("SS1|SS-MLG-001|FAC-AMR-CHK|RED|FEV|" + LocalDate.now());
            a1.setStatus(AlertRecord.Status.OPEN);
            a1.setAssignedFacilityId(chk != null ? chk.getId() : null);
            a1.setCreatedAt(Instant.now().minus(2, ChronoUnit.HOURS));
            alertRepository.save(a1);

            if (melghat.size() > 1) {
                AlertRecord a2 = new AlertRecord();
                a2.setPatientId(melghat.get(1).getId());
                a2.setSeverity(AlertRecord.Severity.RED);
                a2.setRuleScore(10);
                a2.setPathway("sickle_cell");
                a2.setReasons(List.of("Chest pain / breathlessness reported"));
                a2.setChannel(AlertRecord.Channel.SYNC);
                a2.setStatus(AlertRecord.Status.OPEN);
                a2.setAssignedFacilityId(chk != null ? chk.getId() : null);
                a2.setCreatedAt(Instant.now().minus(5, ChronoUnit.HOURS));
                alertRepository.save(a2);
            }
        }

        if (teleConsultRepository.count() == 0 && melghat.size() > 1) {
            TeleConsult tc = new TeleConsult();
            tc.setPatientId(melghat.get(1).getId());
            tc.setSubmittedBy("asha1");
            tc.setSymptomsSummary("Pregnant SCD patient reporting chest discomfort and mild breathlessness.");
            tc.setVitalsSnapshot(Map.of("tempC", 36.8, "spo2", 97));
            tc.setVoiceNoteText("Shortness of breath reported during morning SCD visit in Chikhaldara.");
            tc.setStatus(TeleConsult.Status.WAITING);
            tc.setCreatedAt(Instant.now().minus(3, ChronoUnit.HOURS));
            teleConsultRepository.save(tc);
        }
    }

    private void seedDeviceSession() {
        if (deviceSessionRepository.count() > 0) return;
        DeviceSession ds = new DeviceSession();
        ds.setUserId("asha1");
        ds.setUsername("asha1");
        ds.setDeviceId("DEV-WARDHA-ASHA-01");
        ds.setRevoked(false);
        ds.setLastSeen(Instant.now());
        deviceSessionRepository.save(ds);
    }

    private Facility makeFacility(String code, String name, Facility.Type type, String block, String district, String phone, double lon, double lat) {
        Facility f = new Facility();
        f.setCode(code);
        f.setName(name);
        f.setType(type);
        f.setBlock(block);
        f.setDistrict(district);
        f.setPhone(phone);
        f.setLocation(new GeoJsonPoint(lon, lat));
        return f;
    }
}
