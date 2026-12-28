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
import java.util.ArrayList;
import java.util.List;

@Component
public class SeedDataService implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(SeedDataService.class);

    private final boolean seedEnabled;
    private final String ashaPassword;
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
            if (patientRepository.count() == 0) {
                seedSyntheticDataset(rules);
                log.info("Seeded 40 synthetic patients across Wardha, Nagpur (rural), Gadchiroli, and Chandrapur.");
            } else {
                log.info("Patients collection already populated ({} docs); skipping synthetic seed.", patientRepository.count());
            }
        } catch (Exception ex) {
            log.warn("Seeding skipped or failed (verify MONGODB_URI): {}", ex.getMessage());
        }
    }

    private void seedUsers() {
        createUserIfMissing("asha1", "Sunita Deshmukh", User.Role.ASHA, "Wardha", "Seloo PHC", "Wardha", "mr", ashaPassword, "DEMO_ASHA_PASSWORD");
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
        String[] villages = {"Wardha", "Nagpur (rural)", "Gadchiroli", "Chandrapur"};
        String[] phcPhones = {"07152-240108", "0712-255108", "07132-222108", "07172-251108"};
        String[] firstNames = {
                "Aarav", "Kavita", "Rohan", "Meena", "Prakash", "Sneha", "Vikas", "Anjali", "Dipak", "Pooja",
                "Suresh", "Lata", "Nikhil", "Vaishali", "Ganesh", "Rekha", "Manoj", "Seema", "Kiran", "Archana",
                "Sachin", "Usha", "Mahesh", "Jyoti", "Amol", "Neha", "Tushar", "Radha", "Harish", "Swati",
                "Ajay", "Savita", "Yogesh", "Bharti", "Ramesh", "Komal", "Vijay", "Priya", "Sanjay", "Asha"
        };
        String[] lastNames = {"Meshram", "Pawar", "Gavhane", "Kamble", "Shinde", "Borkar", "Raut", "Patil", "Wankhede", "Gedam"};
        String[] genotypes = {"SS", "SC", "Sbeta0"};

        LocalDate today = LocalDate.now();
        List<Household> households = new ArrayList<>();
        for (int h = 0; h < 12; h++) {
            String village = villages[h % villages.length];
            Household hh = new Household();
            hh.setVillage(village);
            hh.setDistrict(village.equals("Nagpur (rural)") ? "Nagpur" : village);
            hh.setHeadName(firstNames[h] + " " + lastNames[h % lastNames.length]);
            households.add(householdRepository.save(hh));
        }

        for (int i = 0; i < 40; i++) {
            String village = villages[i % villages.length];
            String district = village.equals("Nagpur (rural)") ? "Nagpur" : village;
            String phcPhone = phcPhones[i % phcPhones.length];
            Household hh = households.get(i % households.size());

            Patient p = new Patient();
            p.setSyntheticId(String.format("SYN-%03d", i + 1));
            p.setName(firstNames[i] + " " + lastNames[(i * 3) % lastNames.length]);
            p.setSex(i % 2 == 0 ? "F" : "M");
            p.setAge(i == 0 ? 1 : (6 + (i * 7) % 44)); // patient 0 is child under 2 for red flag test
            p.setVillage(village);
            p.setDistrict(district);
            p.setGenotype(genotypes[i % genotypes.length]);
            p.setOnHydroxyurea(i % 3 != 0);
            p.setPregnant(p.getSex().equals("F") && p.getAge() >= 18 && p.getAge() <= 38 && (i == 4 || i == 12 || i == 20 || i == 28));
            p.setTrimester(p.isPregnant() ? ((i / 4) % 3) + 1 : null);
            p.setHouseholdId(hh.getId());
            p.setPriorCrises12m(i % 5 == 0 ? 3 : (i % 3 == 0 ? 2 : 0));
            p.setLastVisitDate(today.minusDays(i % 4 == 0 ? 68 : (i % 3 == 0 ? 38 : 10)));
            p.setLastCbcDate(p.isOnHydroxyurea() ? today.minusDays(i % 2 == 0 ? 85 : 30) : null);
            p.setProvisionalId(String.format("PROV-%04d", 1000 + i));
            if (i % 2 == 0) {
                p.setAbhaId(String.format("91-%04d-%04d-%04d", 1000 + i, 2000 + i, 3000 + i));
            }
            p.setAssignedAsha("asha1");
            p.setPhcPhone(phcPhone);
            Patient savedPatient = patientRepository.save(p);

            // Grant consent for most patients; leave a few without GENETIC_RESULTS consent to demonstrate masking
            consentRepository.save(makeConsent(savedPatient.getId(), "CARE_TRACKING", true));
            consentRepository.save(makeConsent(savedPatient.getId(), "GENETIC_RESULTS", i % 5 != 4));

            // Add household member + unscreened sibling for realistic alerts
            Household.Member member = new Household.Member(
                    "M-" + (i + 1), savedPatient.getName(), "Self", savedPatient.getAge(), savedPatient.getSex(),
                    "SCREENED", savedPatient.getId(), false
            );
            hh.getMembers().add(member);
            if (i % 4 == 0) {
                Household.Member sib = new Household.Member(
                        "SIB-" + (i + 1), "Sibling of " + firstNames[i], "Sibling",
                        Math.max(1, savedPatient.getAge() - 2), i % 2 == 0 ? "M" : "F",
                        "UNSCREENED", null, true
                );
                hh.getMembers().add(sib);
                hh.getUnscreenedMembers().add(sib);
            }
            householdRepository.save(hh);

            // Seed realistic clinical events to produce RED_FLAG, HIGH, MODERATE, and LOW profiles
            List<PatientEvent> events = new ArrayList<>();
            if (i == 0 || i == 4 || i == 8 || i == 16) {
                // RED_FLAG scenarios (note Wardha has i=0,4,8,12,16...)
                PatientEvent rf = new PatientEvent();
                rf.setPatientId(savedPatient.getId());
                rf.setEventDate(today.minusDays(1));
                rf.setEnteredAt(Instant.now());
                rf.setRecordedBy("asha1");
                if (i == 0) {
                    rf.setType(PatientEvent.TYPE_FEVER);
                    rf.setFeverDays(2);
                    rf.setMaxTempC(39.1);
                    rf.setSeverity(8);
                    rf.setNotes("High fever in child under 2 years");
                } else if (i == 4) {
                    rf.setType(PatientEvent.TYPE_BREATHLESSNESS);
                    rf.setSeverity(8);
                    rf.setNotes("Shortness of breath during pregnancy follow-up");
                } else if (i == 8) {
                    rf.setType(PatientEvent.TYPE_PAIN);
                    rf.setSeverity(8);
                    rf.setSeverePallor(true);
                    rf.setRedFlagCodes(List.of(RiskRuleEngine.RF_PAIN_SEVERE_PALLOR));
                    rf.setNotes("Severe pain with marked pallor");
                } else {
                    rf.setType(PatientEvent.TYPE_PAIN);
                    rf.setSeverity(6);
                    rf.setRedFlagCodes(List.of(RiskRuleEngine.RF_JOINT_SWELLING_REDNESS));
                    rf.setNotes("Joint swelling and redness noted");
                }
                events.add(eventRepository.save(rf));
            } else if (i % 7 == 1 || i % 7 == 2) {
                // HIGH score (no red flag): pain 7+ (+3), low fluid (+2), pallor (+2) -> >=7
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(2), 7, null, false, "Bone/joint pain reported"));
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_LOW_FLUID, today.minusDays(2), null, null, false, "Low water intake during warm weather"));
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_PALLOR, today.minusDays(1), 4, null, true, "Mild pallor and yellow eyes noticed"));
            } else if (i % 5 == 2 || i % 5 == 3) {
                // MODERATE score (4-6): pain 4-6 (+2) + missed doses (+2)
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_PAIN, today.minusDays(3), 5, null, false, "Moderate back pain"));
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_MISSED_DOSE, today.minusDays(4), null, "stockout", false, "Supply delayed at sub-center"));
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_MISSED_DOSE, today.minusDays(2), null, "forgot", false, "Missed while traveling"));
            } else {
                // LOW score (0-3)
                events.add(saveEv(savedPatient.getId(), PatientEvent.TYPE_VISIT, today.minusDays(8), null, null, false, "Routine home check-in completed"));
            }

            // Compute & persist risk snapshot + tasks
            RiskRuleEngine.ExtractedFeatures features = riskRuleEngine.extractFeatures(savedPatient, events, rules, today);
            RiskSnapshot snapshot = riskRuleEngine.evaluateFeatures(savedPatient.getId(), features, rules);
            riskSnapshotRepository.save(snapshot);

            if (snapshot.getLevel() == RiskSnapshot.Level.RED_FLAG) {
                Referral ref = new Referral();
                ref.setPatientId(savedPatient.getId());
                ref.setVillage(savedPatient.getVillage());
                ref.setReason("Refer Immediately: " + String.join("; ", snapshot.getRedFlagReasons()));
                ref.setStatus(Referral.Status.REFERRED);
                // Make patient 0's referral >24h old to demonstrate escalation flag
                ref.setReferredAt(i == 0 ? Instant.now().minusSeconds(30 * 3600L) : Instant.now().minusSeconds(2 * 3600L));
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

    private PatientEvent saveEv(String patientId, String type, LocalDate date, Integer severity, String missedReason, boolean yellowEyes, String notes) {
        PatientEvent ev = new PatientEvent();
        ev.setPatientId(patientId);
        ev.setType(type);
        ev.setEventDate(date);
        ev.setEnteredAt(Instant.now());
        ev.setSeverity(severity);
        ev.setMissedDoseReason(missedReason);
        ev.setYellowEyes(yellowEyes);
        ev.setRecordedBy("asha1");
        ev.setNotes(notes);
        return eventRepository.save(ev);
    }
}
