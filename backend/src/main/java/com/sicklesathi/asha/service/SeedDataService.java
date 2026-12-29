package com.sicklesathi.asha.service;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.RiskRuleEngine;
import com.sicklesathi.common.service.RulesLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Component
public class SeedDataService implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(SeedDataService.class);
    private static final int TARGET_PATIENTS = 150;

    private record VillageMeta(String district, String village, String phc, String phone) {}

    private static final List<VillageMeta> VILLAGES = List.of(
            // Wardha district (5 villages)
            new VillageMeta("Wardha", "Wardha", "Wardha Rural PHC", "07152-240108"),
            new VillageMeta("Wardha", "Seloo", "Seloo PHC", "07152-260108"),
            new VillageMeta("Wardha", "Hinganghat", "Hinganghat PHC", "07153-244108"),
            new VillageMeta("Wardha", "Arvi", "Arvi PHC", "07157-222108"),
            new VillageMeta("Wardha", "Deoli", "Deoli PHC", "07158-255108"),
            // Nagpur rural district (4 villages)
            new VillageMeta("Nagpur rural", "Kamptee", "Kamptee PHC", "07109-288108"),
            new VillageMeta("Nagpur rural", "Hingna", "Hingna PHC", "07104-276108"),
            new VillageMeta("Nagpur rural", "Umred", "Umred PHC", "07116-242108"),
            new VillageMeta("Nagpur rural", "Ramtek", "Ramtek PHC", "07114-255108"),
            // Gadchiroli district (3 villages)
            new VillageMeta("Gadchiroli", "Armori", "Armori PHC", "07137-266108"),
            new VillageMeta("Gadchiroli", "Chamorshi", "Chamorshi PHC", "07135-233108"),
            new VillageMeta("Gadchiroli", "Aheri", "Aheri PHC", "07133-272108"),
            // Chandrapur district (3 villages)
            new VillageMeta("Chandrapur", "Warora", "Warora PHC", "07176-282108"),
            new VillageMeta("Chandrapur", "Bhadravati", "Bhadravati PHC", "07175-266108"),
            new VillageMeta("Chandrapur", "Mul", "Mul PHC", "07174-220108")
    );

    private static final String[] FEMALE_NAMES = {
            "Kavita", "Meena", "Sneha", "Anjali", "Pooja", "Lata", "Vaishali", "Rekha", "Seema", "Archana",
            "Usha", "Jyoti", "Neha", "Radha", "Swati", "Savita", "Bharti", "Komal", "Priya", "Asha",
            "Sunita", "Nandini", "Mangala", "Shubhangi", "Pranjal", "Rupali", "Pallavi", "Smita", "Deepali", "Gauri",
            "Manisha", "Rohini", "Sonali", "Varsha", "Yogita", "Kalyani", "Sujata", "Shital", "Mrunal", "Tejaswini"
    };

    private static final String[] MALE_NAMES = {
            "Aarav", "Rohan", "Prakash", "Vikas", "Dipak", "Suresh", "Nikhil", "Ganesh", "Manoj", "Kiran",
            "Sachin", "Mahesh", "Amol", "Tushar", "Harish", "Ajay", "Yogesh", "Ramesh", "Vijay", "Sanjay",
            "Nitin", "Pravin", "Sandeep", "Rajesh", "Anil", "Santosh", "Ashok", "Dinesh", "Milind", "Vivek",
            "Akash", "Omkar", "Sagar", "Pankaj", "Shubham", "Pratik", "Rohit", "Keshav", "Balaji", "Devendra"
    };

    private static final String[] LAST_NAMES = {
            "Meshram", "Pawar", "Gavhane", "Kamble", "Shinde", "Borkar", "Raut", "Patil",
            "Wankhede", "Gedam", "Madavi", "Atram", "Jadhav", "Deshmukh", "Thakare", "Chavhan",
            "Kharat", "Uikey", "Gajbhiye", "Mundle"
    };

    private static final String[] VISIT_NOTES = {
            "Routine home check-in completed. Drinking water regularly.",
            "Family reminded about keeping hydration up during warm afternoons.",
            "Discussed upcoming clinic check-up and CBC timing with family.",
            "Patient active and attending daily routine without pain complaints.",
            "Checked medicine strip at home; sufficient stock for next 2 weeks.",
            "Reviewed warning signs chart with mother and elder sibling."
    };

    private final boolean seedEnabled;
    private final String ashaPassword;
    private final String nursePassword;
    private final String doctorPassword;
    private final String adminPassword;

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final HouseholdRepository householdRepository;
    private final PatientEventRepository eventRepository;
    private final RiskSnapshotRepository riskSnapshotRepository;
    private final TaskRepository taskRepository;
    private final ReferralRepository referralRepository;
    private final ConsentRepository consentRepository;
    private final RulesLoader rulesLoader;
    private final RiskRuleEngine riskRuleEngine;
    private final EventService eventService;
    private final PasswordEncoder passwordEncoder;

    public SeedDataService(
            @Value("${sicklesathi.seed.enabled:false}") boolean seedEnabled,
            @Value("${sicklesathi.seed.asha-password:}") String ashaPassword,
            @Value("${sicklesathi.seed.nurse-password:}") String nursePassword,
            @Value("${sicklesathi.seed.doctor-password:}") String doctorPassword,
            @Value("${sicklesathi.seed.admin-password:}") String adminPassword,
            UserRepository userRepository,
            PatientRepository patientRepository,
            HouseholdRepository householdRepository,
            PatientEventRepository eventRepository,
            RiskSnapshotRepository riskSnapshotRepository,
            TaskRepository taskRepository,
            ReferralRepository referralRepository,
            ConsentRepository consentRepository,
            RulesLoader rulesLoader,
            RiskRuleEngine riskRuleEngine,
            EventService eventService,
            PasswordEncoder passwordEncoder
    ) {
        this.seedEnabled = seedEnabled;
        this.ashaPassword = ashaPassword;
        this.nursePassword = nursePassword;
        this.doctorPassword = doctorPassword;
        this.adminPassword = adminPassword;
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.householdRepository = householdRepository;
        this.eventRepository = eventRepository;
        this.riskSnapshotRepository = riskSnapshotRepository;
        this.taskRepository = taskRepository;
        this.referralRepository = referralRepository;
        this.consentRepository = consentRepository;
        this.rulesLoader = rulesLoader;
        this.riskRuleEngine = riskRuleEngine;
        this.eventService = eventService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (!seedEnabled) {
            log.info("Startup seeding disabled (SEED_ON_STARTUP=false).");
            return;
        }
        try {
            RulesConfig rules = rulesLoader.ensureRulesInDatabase();
            seedUsers();
            long count = patientRepository.count();
            if (count == 0 || needsV2Reseed(count)) {
                if (count > 0) {
                    log.info("Upgrading illustrative synthetic dataset ({} old patients -> {} patients with consistent sex & 15-village hierarchy).", count, TARGET_PATIENTS);
                    eventRepository.deleteAll();
                    riskSnapshotRepository.deleteAll();
                    taskRepository.deleteAll();
                    referralRepository.deleteAll();
                    consentRepository.deleteAll();
                    householdRepository.deleteAll();
                    patientRepository.deleteAll();
                }
                seedSyntheticDataset(rules);
                log.info("Seeded {} illustrative synthetic patients across 4 districts and 15 villages.", TARGET_PATIENTS);
            } else {
                log.info("Patients collection already populated with v2 synthetic dataset ({} docs); skipping seed.", count);
            }
        } catch (Exception ex) {
            log.warn("Seeding skipped or failed (verify MONGODB_URI): {}", ex.getMessage());
        }
    }

    private boolean needsV2Reseed(long count) {
        return count < 100;
    }

    private void seedUsers() {
        createUserIfMissing("asha1", "Sunita Deshmukh", User.Role.ASHA, "Wardha", "Wardha Rural PHC", "Wardha", "mr", ashaPassword, "DEMO_ASHA_PASSWORD");
        createUserIfMissing("nurse1", "Meera Patil", User.Role.PHC_NURSE, "Wardha", "Wardha Rural PHC", "Wardha", "mr", nursePassword, "DEMO_NURSE_PASSWORD");
        createUserIfMissing("doctor1", "Dr. Rajesh Kulkarni", User.Role.DOCTOR, "Wardha", "Wardha District Hospital", "Wardha", "en", doctorPassword, "DEMO_DOCTOR_PASSWORD");
        createUserIfMissing("admin1", "Program Admin", User.Role.ADMIN, "Wardha", "District Office", "Wardha", "en", adminPassword, "DEMO_ADMIN_PASSWORD");
    }

    private void createUserIfMissing(String username, String name, User.Role role, String village, String phc, String district, String lang, String rawPassword, String envName) {
        if (userRepository.existsByUsername(username)) {
            return;
        }
        if (rawPassword == null || rawPassword.isBlank()) {
            log.warn("Skipping demo user '{}' because environment variable {} is not set.", username, envName);
            return;
        }
        User u = new User();
        u.setUsername(username);
        u.setName(name);
        u.setRole(role);
        u.setVillage(village);
        u.setPhc(phc);
        u.setDistrict(district);
        u.setLanguage(lang);
        u.setPasswordHash(passwordEncoder.encode(rawPassword));
        userRepository.save(u);
    }

    private void seedSyntheticDataset(RulesConfig rules) {
        Random rng = new Random(20261228L); // deterministic illustrative seed
        String[] genotypes = {"SS", "SS", "SC", "Sbeta0"}; // realistic weighting
        LocalDate today = LocalDate.now();
        int vaccineInterval = rules.getVaccineIntervalDays() > 0 ? rules.getVaccineIntervalDays() : 365;

        // Create 52 households spread evenly across the 15 villages
        List<Household> households = new ArrayList<>();
        for (int h = 0; h < 52; h++) {
            VillageMeta vm = VILLAGES.get(h % VILLAGES.size());
            boolean headMale = (h % 3 != 0);
            String headFirst = headMale ? MALE_NAMES[h % MALE_NAMES.length] : FEMALE_NAMES[h % FEMALE_NAMES.length];
            String headLast = LAST_NAMES[h % LAST_NAMES.length];
            Household hh = new Household();
            hh.setVillage(vm.village());
            hh.setDistrict(vm.district());
            hh.setHeadName(headFirst + " " + headLast);
            households.add(householdRepository.save(hh));
        }

        // Group households by village index so every patient belongs to a household in their own village
        Map<String, List<Household>> hhByVillage = new HashMap<>();
        for (Household hh : households) {
            hhByVillage.computeIfAbsent(hh.getVillage(), k -> new ArrayList<>()).add(hh);
        }

        for (int i = 0; i < TARGET_PATIENTS; i++) {
            // Put slightly more patients (16) in Wardha so default ASHA view feels full and rich
            VillageMeta vm;
            if (i < 16) {
                vm = VILLAGES.get(0); // Wardha village
            } else {
                vm = VILLAGES.get((i - 16) % VILLAGES.size());
            }

            List<Household> villageHhs = hhByVillage.get(vm.village());
            Household hh = villageHhs.get(i % villageHhs.size());

            // Sex consistent with first name
            boolean isFemale = (i % 2 == 0);
            if (i == 0) isFemale = false; // infant boy under 2 for clear illustrative case
            if (i == 1 || i == 4 || i == 10 || i == 18 || i == 30) isFemale = true; // ensure pregnant demo cases are strictly F

            String firstName = isFemale
                    ? FEMALE_NAMES[(i + rng.nextInt(3)) % FEMALE_NAMES.length]
                    : MALE_NAMES[(i + rng.nextInt(3)) % MALE_NAMES.length];
            String lastName = LAST_NAMES[(i * 3 + rng.nextInt(2)) % LAST_NAMES.length];
            String sex = isFemale ? "F" : "M";

            // Plausible ages including infants under 2
            int age;
            if (i == 0 || i == 25 || i == 62 || i == 98 || i == 132) {
                age = 1; // child under 2 years
            } else if (i == 1 || i == 4 || i == 10 || i == 18 || i == 30 || i == 54 || i == 80 || i == 112) {
                age = 21 + (i % 14); // 21-34 for pregnant female cases
            } else {
                int bucket = rng.nextInt(10);
                if (bucket < 3) age = 3 + rng.nextInt(11);       // child 3-13
                else if (bucket < 6) age = 14 + rng.nextInt(15); // adolescent / young adult 14-28
                else if (bucket < 9) age = 29 + rng.nextInt(20); // adult 29-48
                else age = 49 + rng.nextInt(16);                 // older adult 49-64
            }

            boolean pregnant = isFemale && age >= 18 && age <= 38
                    && (i == 1 || i == 4 || i == 10 || i == 18 || i == 30 || i == 54 || i == 80 || i == 112);

            Patient p = new Patient();
            p.setSyntheticId(String.format("SYN-%03d", i + 1));
            p.setName(firstName + " " + lastName);
            p.setSex(sex);
            p.setAge(age);
            p.setVillage(vm.village());
            p.setDistrict(vm.district());
            p.setPhc(vm.phc());
            p.setPhcPhone(vm.phone());
            p.setGenotype(genotypes[(i + rng.nextInt(2)) % genotypes.length]);
            p.setOnHydroxyurea(age >= 2 && (i % 3 != 0));
            p.setPregnant(pregnant);
            p.setTrimester(pregnant ? ((i % 3) + 1) : null);
            p.setHouseholdId(hh.getId());
            p.setPriorCrises12m(i % 6 == 0 ? 3 : (i % 4 == 0 ? 2 : (i % 3 == 0 ? 1 : 0)));
            p.setProvisionalId(String.format("PROV-%04d", 1000 + i));
            if (i % 5 != 4) {
                p.setAbhaId(String.format("91-%04d-%04d-%04d", 1000 + i, 2000 + (i * 3) % 7000, 3000 + (i * 7) % 6000));
            }
            p.setAssignedAsha("asha1");

            // Vaccinations with intervals from rules.json
            List<Patient.VaccinationRecord> vaccs = new ArrayList<>();
            int pcvDaysAgo = 90 + rng.nextInt(360);
            LocalDate pcvDate = today.minusDays(pcvDaysAgo);
            LocalDate pcvNext = pcvDate.plusDays(vaccineInterval);
            vaccs.add(new Patient.VaccinationRecord(
                    "Pneumococcal (annual review)",
                    pcvDate,
                    pcvNext,
                    pcvNext.isBefore(today) ? "OVERDUE" : (pcvNext.isBefore(today.plusDays(30)) ? "DUE" : "COMPLETED")
            ));
            int fluDaysAgo = 60 + rng.nextInt(370);
            LocalDate fluDate = today.minusDays(fluDaysAgo);
            LocalDate fluNext = fluDate.plusDays(vaccineInterval);
            vaccs.add(new Patient.VaccinationRecord(
                    "Seasonal influenza",
                    fluDate,
                    fluNext,
                    fluNext.isBefore(today) ? "OVERDUE" : (fluNext.isBefore(today.plusDays(30)) ? "DUE" : "COMPLETED")
            ));
            p.setVaccinations(vaccs);

            // Last CBC date (some overdue for HU patients)
            if (p.isOnHydroxyurea()) {
                int cbcDaysAgo = (i % 3 == 0) ? (80 + rng.nextInt(45)) : (15 + rng.nextInt(55));
                p.setLastCbcDate(today.minusDays(cbcDaysAgo));
            }

            // Generate 6 to 12 months of visit history (0 to 3 visits/month with realistic gaps)
            List<PatientEvent> events = new ArrayList<>();
            int historyMonths = 6 + rng.nextInt(7); // 6..12 months
            LocalDate latestVisit = null;
            boolean forceOverdue = (i % 5 == 0);
            boolean forceSevereOverdue = (i % 9 == 0);

            for (int m = historyMonths; m >= 0; m--) {
                LocalDate monthStart = today.minusMonths(m).withDayOfMonth(1);
                int visitsThisMonth;
                if (m == 0 && (forceOverdue || forceSevereOverdue)) {
                    visitsThisMonth = 0;
                } else if (m == 1 && forceSevereOverdue) {
                    visitsThisMonth = 0;
                } else {
                    visitsThisMonth = rng.nextInt(4); // 0..3 visits per month
                    if (m > 0 && rng.nextInt(4) == 0) visitsThisMonth = 0; // intentional gap month
                }

                for (int v = 0; v < visitsThisMonth; v++) {
                    int maxDay = Math.min(28, monthStart.lengthOfMonth());
                    int day = 1 + rng.nextInt(maxDay);
                    LocalDate vDate = monthStart.withDayOfMonth(day);
                    if (vDate.isAfter(today)) vDate = today.minusDays(rng.nextInt(5));
                    if (forceSevereOverdue && vDate.isAfter(today.minusDays(62))) continue;
                    if (forceOverdue && vDate.isAfter(today.minusDays(32))) continue;

                    Map<String, Object> details = new LinkedHashMap<>();
                    details.put("pulse", 72 + rng.nextInt(26));
                    details.put("spo2", 96 + rng.nextInt(4));
                    details.put("weightKg", age < 5 ? (7 + rng.nextInt(8)) : (age < 15 ? (22 + rng.nextInt(25)) : (46 + rng.nextInt(24))));
                    details.put("cbcDone", p.isOnHydroxyurea() && rng.nextInt(4) == 0);

                    String note = VISIT_NOTES[rng.nextInt(VISIT_NOTES.length)];
                    events.add(buildHistoricalEvent(null, PatientEvent.TYPE_VISIT, vDate, null, null, false, false, null, null, null, note, details));
                    if (latestVisit == null || vDate.isAfter(latestVisit)) {
                        latestVisit = vDate;
                    }
                }

                // Occasional historical pain/hydration events 2-10 months ago
                if (m >= 1 && m <= 9 && rng.nextInt(5) == 0) {
                    LocalDate eDate = monthStart.withDayOfMonth(5 + rng.nextInt(20));
                    if (!eDate.isAfter(today.minusDays(20))) {
                        int sev = 2 + rng.nextInt(5);
                        Map<String, Object> details = new LinkedHashMap<>();
                        details.put("bodyArea", rng.nextBoolean() ? "joints" : "back");
                        details.put("duration", "1 day");
                        details.put("homeReliefWorked", true);
                        events.add(buildHistoricalEvent(null, PatientEvent.TYPE_PAIN, eDate, sev, null, false, false, null, null, null,
                                "Mild to moderate pain episode noted during follow-up; advised rest and fluids.", details));
                    }
                }
            }

            if (latestVisit == null) {
                latestVisit = today.minusDays(forceSevereOverdue ? 72 : (forceOverdue ? 40 : 12));
            }
            p.setLastVisitDate(latestVisit);
            Patient savedPatient = patientRepository.save(p);

            // Attach patientId and save historical events
            for (PatientEvent e : events) {
                e.setPatientId(savedPatient.getId());
            }
            List<PatientEvent> savedEvents = new ArrayList<>();
            if (!events.isEmpty()) {
                savedEvents.addAll(eventRepository.saveAll(events));
            }

            // Add recent events (within 14-day lookback) to create balanced RED_FLAG, HIGH, MODERATE, LOW cohorts
            if (i == 0 || i == 4 || i == 8 || i == 15 || i == 24 || i == 39 || i == 61 || i == 88 || i == 121) {
                PatientEvent rf;
                if (i == 0 || i == 24 || i == 61) {
                    Map<String, Object> d = Map.of("temperatureC", 39.1, "feverDays", 2, "stillPresent", true);
                    rf = buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_FEVER, today.minusDays(1), 8, null, false, false,
                            2, 39.1, null, "Fever for 2 days, child drinking little water. Escalated for urgent check.", d);
                } else if (i == 4 || i == 39) {
                    Map<String, Object> d = Map.of("area", "chest");
                    rf = buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_BREATHLESSNESS, today.minusDays(1), 8, null, false, false,
                            null, null, List.of(RiskRuleEngine.RF_CHEST_PAIN_BREATHLESSNESS),
                            "Shortness of breath and chest discomfort reported during home visit.", d);
                } else if (i == 8 || i == 88) {
                    Map<String, Object> d = Map.of("bodyArea", "arms_legs", "duration", "2 days", "homeReliefWorked", false);
                    rf = buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(1), 8, null, false, true,
                            null, null, List.of(RiskRuleEngine.RF_PAIN_SEVERE_PALLOR),
                            "Severe limb pain with marked pallor observed by ASHA.", d);
                } else {
                    Map<String, Object> d = Map.of("bodyArea", "joints", "duration", "1 day", "homeReliefWorked", false);
                    rf = buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(2), 6, null, false, false,
                            null, null, List.of(RiskRuleEngine.RF_JOINT_SWELLING_REDNESS),
                            "Swelling and redness over left knee joint reported.", d);
                }
                savedEvents.add(eventRepository.save(rf));
            } else if (i % 7 == 1 || i % 7 == 2) {
                // HIGH score (no red flag): pain 7+ (+3), low fluid (+2), pallor/yellow eyes (+2)
                savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(2), 7, null, false, false,
                        null, null, null, "Severe pain in back and legs; advised medical evaluation.", Map.of("bodyArea", "back", "duration", "2 days", "homeReliefWorked", false))));
                savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_LOW_FLUID, today.minusDays(2), null, null, false, false,
                        null, null, null, "Only 2-3 glasses of water taken yesterday.", Map.of("glassesPerDay", 3, "vomitingOrDiarrhoea", false))));
                savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_PALLOR, today.minusDays(1), 4, null, true, false,
                        null, null, null, "Mild pallor and slight yellow eyes noticed in daylight.", null)));
            } else if (i % 5 == 2 || i % 5 == 3) {
                // MODERATE score (4-6)
                savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(3), 5, null, false, false,
                        null, null, null, "Moderate joint pain after farm work; resting at home.", Map.of("bodyArea", "joints", "duration", "1 day", "homeReliefWorked", true))));
                if (p.isOnHydroxyurea()) {
                    savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_MISSED_DOSE, today.minusDays(4), null, "stockout", false, false,
                            null, null, null, "Sub-center out of supply during last visit.", Map.of("medicineGroup", "hydroxyurea", "daysMissed", 2))));
                    savedEvents.add(eventRepository.save(buildHistoricalEvent(savedPatient.getId(), PatientEvent.TYPE_MISSED_DOSE, today.minusDays(2), null, "forgot", false, false,
                            null, null, null, "Missed while visiting relatives in neighbouring village.", Map.of("medicineGroup", "hydroxyurea", "daysMissed", 1))));
                }
            }

            // Consents (leave ~15% without GENETIC_RESULTS consent to demonstrate masking)
            consentRepository.save(makeConsent(savedPatient.getId(), "CARE_TRACKING", true));
            consentRepository.save(makeConsent(savedPatient.getId(), "GENETIC_RESULTS", i % 7 != 6));

            // Household member + unscreened siblings
            hh.getMembers().add(new Household.Member(
                    "M-" + (i + 1), savedPatient.getName(), i % 3 == 0 ? "Head" : "Member",
                    savedPatient.getAge(), savedPatient.getSex(), "SCREENED", savedPatient.getId(), false
            ));
            if (i % 4 == 0) {
                boolean sibFemale = !isFemale;
                String sibFirst = sibFemale ? FEMALE_NAMES[(i + 7) % FEMALE_NAMES.length] : MALE_NAMES[(i + 7) % MALE_NAMES.length];
                Household.Member sib = new Household.Member(
                        "SIB-" + (i + 1), sibFirst + " " + lastName, "Sibling",
                        Math.max(1, savedPatient.getAge() - 2), sibFemale ? "F" : "M",
                        "UNSCREENED", null, true
                );
                hh.getMembers().add(sib);
                hh.getUnscreenedMembers().add(sib);
            }
            householdRepository.save(hh);

            // Risk snapshot + tasks + auto referral on RED_FLAG
            RiskRuleEngine.ExtractedFeatures features = riskRuleEngine.extractFeatures(savedPatient, savedEvents, rules, today);
            RiskSnapshot snapshot = riskRuleEngine.evaluateFeatures(savedPatient.getId(), features, rules);
            riskSnapshotRepository.save(snapshot);

            if (snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
                Referral ref = new Referral();
                ref.setPatientId(savedPatient.getId());
                ref.setVillage(savedPatient.getVillage());
                ref.setReason("Refer Immediately: " + String.join("; ", snapshot.getRedFlagReasons()));
                ref.setStatus(i == 4 ? Referral.Status.REACHED : Referral.Status.REFERRED);
                ref.setReferredAt(i == 0 ? Instant.now().minusSeconds(30 * 3600L) : Instant.now().minusSeconds((2 + (i % 10)) * 3600L));
                if (i == 4) ref.setReachedAt(Instant.now().minusSeconds(3600L));
                ref.setEscalated(i == 0);
                if (i == 0) ref.setEscalatedAt(Instant.now());
                ref.setCreatedBy("system-seed");
                referralRepository.save(ref);
            }

            eventService.syncPatientTasks(savedPatient, features, rules, today, "asha1");
        }
    }

    private Consent makeConsent(String patientId, String purpose, boolean granted) {
        Consent c = new Consent();
        c.setPatientId(patientId);
        c.setPurpose(purpose);
        c.setGranted(granted);
        c.setGrantedAt(Instant.now());
        c.setRecordedBy("system-seed");
        return c;
    }

    private PatientEvent buildHistoricalEvent(
            String patientId,
            String type,
            LocalDate date,
            Integer severity,
            String missedReason,
            boolean yellowEyes,
            boolean severePallor,
            Integer feverDays,
            Double maxTempC,
            List<String> redFlagCodes,
            String notes,
            Map<String, Object> details
    ) {
        PatientEvent ev = new PatientEvent();
        ev.setPatientId(patientId);
        ev.setType(type);
        ev.setEventDate(date);
        ev.setEnteredAt(date.atTime(10, 0).toInstant(ZoneOffset.UTC));
        ev.setSeverity(severity);
        ev.setMissedDoseReason(missedReason);
        ev.setYellowEyes(yellowEyes);
        ev.setSeverePallor(severePallor);
        ev.setFeverDays(feverDays);
        ev.setMaxTempC(maxTempC);
        if (redFlagCodes != null) {
            ev.setRedFlagCodes(new ArrayList<>(redFlagCodes));
        }
        ev.setRecordedBy("asha1");
        ev.setNotes(notes);
        if (details != null && !details.isEmpty()) {
            ev.setDetails(new LinkedHashMap<>(details));
        }
        return ev;
    }
}
