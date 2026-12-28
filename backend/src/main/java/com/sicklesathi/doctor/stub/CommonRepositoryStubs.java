package com.sicklesathi.doctor.stub;

import com.sicklesathi.doctor.stub.CommonModelStubs.*;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Minimal repository interface stubs for the Doctor package.
 * TODO: Replace with Spring Data MongoDB repositories from com.sicklesathi.common.repository once merged to main.
 */
public final class CommonRepositoryStubs {

    private CommonRepositoryStubs() {}

    public interface PatientReadRepo {
        List<PatientDoc> findAll();
        Optional<PatientDoc> findByIdOrSyntheticId(String id);
    }

    public interface HouseholdReadRepo {
        Optional<HouseholdDoc> findById(String householdId);
    }

    public interface EventReadRepo {
        List<EventDoc> findByPatientIdSince(String patientId, Instant since);
        List<EventDoc> findMissedDoseEvents();
    }

    public interface RiskSnapshotReadRepo {
        List<RiskSnapshotDoc> findLatestForAllPatients();
        Optional<RiskSnapshotDoc> findLatestByPatientId(String patientId);
    }

    public interface TaskReadRepo {
        List<TaskDoc> findAll();
        List<TaskDoc> findByPatientIdAndStatusNot(String patientId, String status);
    }

    public interface ReferralReadRepo {
        List<ReferralDoc> findAll();
        List<ReferralDoc> findByPatientId(String patientId);
    }

    public interface ConsentReadRepo {
        Optional<ConsentDoc> findByPatientIdAndPurpose(String patientId, String purpose);
        List<ConsentDoc> findAll();
    }

    public interface RulesStoreRepo {
        Optional<RulesDoc> findLatest();
        RulesDoc save(RulesDoc rules);
    }

    public interface AuditLogStoreRepo {
        List<AuditLogDoc> findByEntityPrefixOrderByAtDesc(String prefix);
        AuditLogDoc save(AuditLogDoc log);
    }
}
