package com.sicklesathi.common.repository;

import com.sicklesathi.common.model.Referral;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface ReferralRepository extends MongoRepository<Referral, String> {
    List<Referral> findByPatientIdOrderByReferredAtDesc(String patientId);
    List<Referral> findByStatusOrderByReferredAtDesc(Referral.Status status);
    List<Referral> findByVillageIgnoreCaseOrderByReferredAtDesc(String village);
    List<Referral> findAllByOrderByReferredAtDesc();
}
