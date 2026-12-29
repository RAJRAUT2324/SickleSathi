package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.index.TextIndexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "patients")
@CompoundIndex(name = "district_village_idx", def = "{'district': 1, 'village': 1}")
public class Patient {
    public static class VaccinationRecord {
        private String name;
        private LocalDate date;
        private LocalDate nextDueDate;
        private String status; // COMPLETED | DUE | OVERDUE

        public VaccinationRecord() {}
        public VaccinationRecord(String name, LocalDate date, LocalDate nextDueDate, String status) {
            this.name = name;
            this.date = date;
            this.nextDueDate = nextDueDate;
            this.status = status;
        }

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public LocalDate getDate() { return date; }
        public void setDate(LocalDate date) { this.date = date; }
        public LocalDate getNextDueDate() { return nextDueDate; }
        public void setNextDueDate(LocalDate nextDueDate) { this.nextDueDate = nextDueDate; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    @Id
    private String id;
    @Indexed(unique = true)
    private String syntheticId;
    @TextIndexed
    private String name;
    private int age;
    private String sex; // F | M | O
    @Indexed
    private String village;
    @Indexed
    private String district;
    private String genotype; // SS | SC | Sbeta0
    private boolean onHydroxyurea;
    private boolean isPregnant;
    private Integer trimester; // 1 | 2 | 3 | null
    @Indexed
    private String householdId;
    private LocalDate lastVisitDate;
    private LocalDate lastCbcDate;
    private int priorCrises12m;
    @Indexed(sparse = true)
    private String abhaId;
    private String provisionalId;
    private String assignedAsha;
    private String phc;
    private String phcPhone;
    private List<VaccinationRecord> vaccinations = new ArrayList<>();

    // Phase 2 additive fields (v3 multi-pathway continuity)
    private String bloodGroup; // A+ | A- | B+ | B- | O+ | O- | AB+ | AB-
    private String malnutritionStatus; // NORMAL | MAM | SAM
    private Double muacCm;
    private List<String> allergies = new ArrayList<>();
    private List<String> activeMedications = new ArrayList<>(); // names only, NO doses
    private boolean isMigrated;
    private String migrationDestination;
    @Indexed
    private String phoneticKey;
    private long syncVersion = 1L;
    private Instant clientUpdatedAt;
    private String assignedAshaId;
    private String familyUnitId; // mirrors householdId

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getSyntheticId() { return syntheticId; }
    public void setSyntheticId(String syntheticId) { this.syntheticId = syntheticId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getAge() { return age; }
    public void setAge(int age) { this.age = age; }
    public String getSex() { return sex; }
    public void setSex(String sex) { this.sex = sex; }
    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public String getGenotype() { return genotype; }
    public void setGenotype(String genotype) { this.genotype = genotype; }
    public boolean isOnHydroxyurea() { return onHydroxyurea; }
    public void setOnHydroxyurea(boolean onHydroxyurea) { this.onHydroxyurea = onHydroxyurea; }
    public boolean isPregnant() { return isPregnant; }
    public void setPregnant(boolean pregnant) { isPregnant = pregnant; }
    public Integer getTrimester() { return trimester; }
    public void setTrimester(Integer trimester) { this.trimester = trimester; }
    public String getHouseholdId() { return householdId; }
    public void setHouseholdId(String householdId) { this.householdId = householdId; }
    public LocalDate getLastVisitDate() { return lastVisitDate; }
    public void setLastVisitDate(LocalDate lastVisitDate) { this.lastVisitDate = lastVisitDate; }
    public LocalDate getLastCbcDate() { return lastCbcDate; }
    public void setLastCbcDate(LocalDate lastCbcDate) { this.lastCbcDate = lastCbcDate; }
    public int getPriorCrises12m() { return priorCrises12m; }
    public void setPriorCrises12m(int priorCrises12m) { this.priorCrises12m = priorCrises12m; }
    public String getAbhaId() { return abhaId; }
    public void setAbhaId(String abhaId) { this.abhaId = abhaId; }
    public String getProvisionalId() { return provisionalId; }
    public void setProvisionalId(String provisionalId) { this.provisionalId = provisionalId; }
    public String getAssignedAsha() { return assignedAsha; }
    public void setAssignedAsha(String assignedAsha) { this.assignedAsha = assignedAsha; }
    public String getPhc() { return phc; }
    public void setPhc(String phc) { this.phc = phc; }
    public String getPhcPhone() { return phcPhone; }
    public void setPhcPhone(String phcPhone) { this.phcPhone = phcPhone; }
    public List<VaccinationRecord> getVaccinations() { return vaccinations; }
    public void setVaccinations(List<VaccinationRecord> vaccinations) { this.vaccinations = vaccinations; }
    public String getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }
    public String getMalnutritionStatus() { return malnutritionStatus; }
    public void setMalnutritionStatus(String malnutritionStatus) { this.malnutritionStatus = malnutritionStatus; }
    public Double getMuacCm() { return muacCm; }
    public void setMuacCm(Double muacCm) { this.muacCm = muacCm; }
    public List<String> getAllergies() { return allergies; }
    public void setAllergies(List<String> allergies) { this.allergies = allergies; }
    public List<String> getActiveMedications() { return activeMedications; }
    public void setActiveMedications(List<String> activeMedications) { this.activeMedications = activeMedications; }
    public boolean isMigrated() { return isMigrated; }
    public void setMigrated(boolean migrated) { isMigrated = migrated; }
    public String getMigrationDestination() { return migrationDestination; }
    public void setMigrationDestination(String migrationDestination) { this.migrationDestination = migrationDestination; }
    public String getPhoneticKey() { return phoneticKey; }
    public void setPhoneticKey(String phoneticKey) { this.phoneticKey = phoneticKey; }
    public long getSyncVersion() { return syncVersion; }
    public void setSyncVersion(long syncVersion) { this.syncVersion = syncVersion; }
    public Instant getClientUpdatedAt() { return clientUpdatedAt; }
    public void setClientUpdatedAt(Instant clientUpdatedAt) { this.clientUpdatedAt = clientUpdatedAt; }
    public String getAssignedAshaId() { return assignedAshaId; }
    public void setAssignedAshaId(String assignedAshaId) { this.assignedAshaId = assignedAshaId; }
    public String getFamilyUnitId() { return familyUnitId != null ? familyUnitId : householdId; }
    public void setFamilyUnitId(String familyUnitId) { this.familyUnitId = familyUnitId; }
}
