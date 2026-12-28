package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Document(collection = "patients")
public class Patient {
    @Id
    private String id;
    @Indexed(unique = true)
    private String syntheticId;
    private String name;
    private int age;
    private String sex; // F | M | O
    @Indexed
    private String village;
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
    private String abhaId;
    private String provisionalId;
    private String assignedAsha;
    private String phcPhone;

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
    public String getPhcPhone() { return phcPhone; }
    public void setPhcPhone(String phcPhone) { this.phcPhone = phcPhone; }
}
