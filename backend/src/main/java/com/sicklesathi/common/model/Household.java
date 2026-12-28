package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Document(collection = "households")
public class Household {
    public static class Member {
        private String memberId;
        private String name;
        private String relation;
        private int age;
        private String sex;
        private String screeningStatus; // SCREENED | UNSCREENED | PENDING
        private String patientId; // optional link to patients collection
        private boolean isSibling;

        public Member() {}
        public Member(String memberId, String name, String relation, int age, String sex,
                      String screeningStatus, String patientId, boolean isSibling) {
            this.memberId = memberId;
            this.name = name;
            this.relation = relation;
            this.age = age;
            this.sex = sex;
            this.screeningStatus = screeningStatus;
            this.patientId = patientId;
            this.isSibling = isSibling;
        }

        public String getMemberId() { return memberId; }
        public void setMemberId(String memberId) { this.memberId = memberId; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getRelation() { return relation; }
        public void setRelation(String relation) { this.relation = relation; }
        public int getAge() { return age; }
        public void setAge(int age) { this.age = age; }
        public String getSex() { return sex; }
        public void setSex(String sex) { this.sex = sex; }
        public String getScreeningStatus() { return screeningStatus; }
        public void setScreeningStatus(String screeningStatus) { this.screeningStatus = screeningStatus; }
        public String getPatientId() { return patientId; }
        public void setPatientId(String patientId) { this.patientId = patientId; }
        public boolean isSibling() { return isSibling; }
        public void setSibling(boolean sibling) { isSibling = sibling; }
    }

    @Id
    private String id;
    @Indexed
    private String village;
    private String district;
    private String headName;
    private List<Member> members = new ArrayList<>();
    private List<Member> unscreenedMembers = new ArrayList<>();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public String getHeadName() { return headName; }
    public void setHeadName(String headName) { this.headName = headName; }
    public List<Member> getMembers() { return members; }
    public void setMembers(List<Member> members) { this.members = members; }
    public List<Member> getUnscreenedMembers() { return unscreenedMembers; }
    public void setUnscreenedMembers(List<Member> unscreenedMembers) { this.unscreenedMembers = unscreenedMembers; }
}
