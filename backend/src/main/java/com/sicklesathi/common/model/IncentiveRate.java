package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "incentive_rates")
public class IncentiveRate {
    @Id
    private String id;
    @Indexed(unique = true)
    private String activityType;
    private String label;
    private int amountInr;
    private String note = "ILLUSTRATIVE placeholder rate — not an official government schedule.";

    public IncentiveRate() {}
    public IncentiveRate(String activityType, String label, int amountInr) {
        this.activityType = activityType;
        this.label = label;
        this.amountInr = amountInr;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getActivityType() { return activityType; }
    public void setActivityType(String activityType) { this.activityType = activityType; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public int getAmountInr() { return amountInr; }
    public void setAmountInr(int amountInr) { this.amountInr = amountInr; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
