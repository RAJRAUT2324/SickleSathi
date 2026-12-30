package com.sicklesathi.alerts;

import com.sicklesathi.common.model.*;
import com.sicklesathi.common.repository.*;
import com.sicklesathi.common.service.AuditService;
import com.sicklesathi.common.service.RulesLoader;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class MonitoringAgentServiceTest {

    private List<Patient> patients;
    private List<RiskSnapshot> snapshots;
    private List<User> users;
    private List<Notification> store;
    private MonitoringAgentService service;

    @SuppressWarnings("unchecked")
    private static <T> T stub(Class<T> iface, java.lang.reflect.InvocationHandler handler) {
        return (T) Proxy.newProxyInstance(iface.getClassLoader(), new Class<?>[]{iface}, handler);
    }

    @BeforeEach
    void setUp() {
        patients = new ArrayList<>();
        snapshots = new ArrayList<>();
        users = new ArrayList<>();
        store = new ArrayList<>();

        PatientRepository patientRepo = stub(PatientRepository.class, (proxy, method, args) -> {
            if ("findAll".equals(method.getName())) return new ArrayList<>(patients);
            return null;
        });
        RiskSnapshotRepository snapRepo = stub(RiskSnapshotRepository.class, (proxy, method, args) -> {
            if ("findAll".equals(method.getName())) return new ArrayList<>(snapshots);
            return null;
        });
        UserRepository userRepo = stub(UserRepository.class, (proxy, method, args) -> {
            if ("findAll".equals(method.getName())) return new ArrayList<>(users);
            return null;
        });
        NotificationRepository notifRepo = stub(NotificationRepository.class, (proxy, method, args) -> {
            if ("findAllByOrderByCreatedAtDesc".equals(method.getName())) return new ArrayList<>(store);
            if ("save".equals(method.getName())) {
                Notification n = (Notification) args[0];
                if (n.getId() == null) n.setId("notif-" + (store.size() + 1));
                store.removeIf(x -> x.getId().equals(n.getId()));
                store.add(0, n);
                return n;
            }
            return null;
        });

        RulesConfig rules = new RulesConfig();
        rules.setReferralEscalationHours(24);
        RulesLoader rulesLoader = new RulesLoader(null, null, "") {
            @Override
            public RulesConfig getActiveRules() {
                return rules;
            }
        };
        AuditService auditService = new AuditService(null) {
            @Override
            public void log(String actorId, String action, String entity, String entityId, String details) {
                // no-op for unit test
            }
        };
        EmailAlertSender dryRunSender = new EmailAlertSender(true, "", 465, "", "", "noreply@test.local", "");

        service = new MonitoringAgentService(
                patientRepo, snapRepo, userRepo, notifRepo, dryRunSender, rulesLoader, auditService,
                0.65, 12, "http://localhost:5174"
        );
    }

    @Test
    void redFlagEmailIsDeidentifiedAndUsesDryRun() {
        Patient p = new Patient();
        p.setId("p1");
        p.setSyntheticId("SYN-001");
        p.setName("Kavita SecretName");
        p.setPhcPhone("9876543210");
        p.setGenotype("HbSS");
        p.setVillage("Wardha");
        p.setAssignedAsha("asha1");
        patients.add(p);

        RiskSnapshot snap = new RiskSnapshot();
        snap.setId("s1");
        snap.setPatientId("p1");
        snap.setLevel(RiskSnapshot.Level.RED_FLAG);
        snap.setRedFlagReasons(List.of("Any fever or infection"));
        snap.setComputedAt(Instant.now());
        snapshots.add(snap);

        var summary = service.runOnce(Instant.now());
        assertEquals(1, summary.alertsTriggered());
        Notification n = store.get(0);
        assertEquals("DRY_RUN_LOGGED", n.getStatus());
        assertEquals("[SickleSathi] Urgent: patient SYN-001 needs review", n.getSubject());
        assertTrue(n.getBodyPreview().contains("Refer Immediately"));
        assertFalse(n.getBodyPreview().toLowerCase().contains("kavita"));
        assertFalse(n.getBodyPreview().contains("9876543210"));
        assertFalse(n.getBodyPreview().contains("HbSS"));
    }

    @Test
    void mlOnlyAlertUsesReviewRecommendedWordingAndRespectsThreshold() {
        RiskSnapshot lowMl = new RiskSnapshot();
        lowMl.setLevel(RiskSnapshot.Level.LOW);
        RiskSnapshot.MlSecondOpinion opLow = new RiskSnapshot.MlSecondOpinion();
        opLow.setProbability(0.40);
        lowMl.setMlSecondOpinion(opLow);
        assertNull(service.evaluateTrigger(lowMl));

        RiskSnapshot highMl = new RiskSnapshot();
        highMl.setLevel(RiskSnapshot.Level.MODERATE);
        RiskSnapshot.MlSecondOpinion opHigh = new RiskSnapshot.MlSecondOpinion();
        opHigh.setProbability(0.75);
        highMl.setMlSecondOpinion(opHigh);
        assertEquals(AlertEmailBuilder.TRIGGER_ML_FLAG, service.evaluateTrigger(highMl));

        Patient p = new Patient();
        p.setId("p2");
        p.setSyntheticId("SYN-002");
        p.setVillage("Seloo");
        var email = AlertEmailBuilder.build(p, highMl, AlertEmailBuilder.TRIGGER_ML_FLAG, "http://localhost:5174", Instant.now());
        assertTrue(email.body().toLowerCase().contains("review recommended"));
        assertFalse(email.body().contains("Refer Immediately"));
    }

    @Test
    void cooldownAndDedupePreventRepeatedAlertsAndEscalationFiresPast24h() {
        Patient p = new Patient();
        p.setId("p3");
        p.setSyntheticId("SYN-003");
        p.setVillage("Arvi");
        p.setAssignedAsha("asha1");
        patients.add(p);

        RiskSnapshot snap = new RiskSnapshot();
        snap.setId("s3");
        snap.setPatientId("p3");
        snap.setLevel(RiskSnapshot.Level.RED_FLAG);
        snap.setRedFlagReasons(List.of("Chest pain or breathlessness"));
        Instant t0 = Instant.now().minus(30, ChronoUnit.HOURS);
        snap.setComputedAt(t0);
        snapshots.add(snap);

        var r1 = service.runOnce(t0);
        assertEquals(1, r1.alertsTriggered());
        assertEquals(0, r1.escalationsTriggered());

        // Same snapshot / within 12h cooldown -> skipped
        var r2 = service.runOnce(t0.plus(2, ChronoUnit.HOURS));
        assertEquals(0, r2.alertsTriggered());
        assertEquals(1, r2.skippedCooldownOrDedupe());

        // 25h later, unacknowledged -> PHC escalation fires once
        var r3 = service.runOnce(t0.plus(25, ChronoUnit.HOURS));
        assertEquals(1, r3.escalationsTriggered());
    }
}
