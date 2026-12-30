package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "users")
public class User {
    public enum Role { ASHA, PHC_NURSE, DOCTOR, ADMIN }

    @Id
    private String id;
    @Indexed(unique = true)
    private String username;
    private String name;
    private Role role;
    private String village;
    private String phc;
    private String district;
    private String language = "en";
    private String passwordHash;
    private String phone;
    private String email;
    private boolean emailAlertsEnabled = true;
    private String pendingVillage;
    private String pendingPhc;
    private java.time.Instant pendingApprovalAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public String getVillage() { return village; }
    public void setVillage(String village) { this.village = village; }
    public String getPhc() { return phc; }
    public void setPhc(String phc) { this.phc = phc; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public boolean isEmailAlertsEnabled() { return emailAlertsEnabled; }
    public void setEmailAlertsEnabled(boolean emailAlertsEnabled) { this.emailAlertsEnabled = emailAlertsEnabled; }
    public String getPendingVillage() { return pendingVillage; }
    public void setPendingVillage(String pendingVillage) { this.pendingVillage = pendingVillage; }
    public String getPendingPhc() { return pendingPhc; }
    public void setPendingPhc(String pendingPhc) { this.pendingPhc = pendingPhc; }
    public java.time.Instant getPendingApprovalAt() { return pendingApprovalAt; }
    public void setPendingApprovalAt(java.time.Instant pendingApprovalAt) { this.pendingApprovalAt = pendingApprovalAt; }
}
