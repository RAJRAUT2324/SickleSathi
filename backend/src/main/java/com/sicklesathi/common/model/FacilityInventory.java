package com.sicklesathi.common.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "facility_inventory")
@CompoundIndex(name = "facility_item_idx", def = "{'facilityId': 1, 'itemName': 1}", unique = true)
public class FacilityInventory {
    @Id
    private String id;
    @Indexed
    private String facilityId;
    @Indexed
    private String itemName; // Anti-Snake Venom | Blood O- | Blood O+ | Blood A+ | Blood B+ | Blood AB+ | Oxygen cylinders | Hydroxyurea stock | IFA tablets | ORS packets
    private int quantity;
    private int reorderThreshold;
    private String unit;
    private Instant updatedAt;
    private String updatedBy;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getFacilityId() { return facilityId; }
    public void setFacilityId(String facilityId) { this.facilityId = facilityId; }
    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public int getReorderThreshold() { return reorderThreshold; }
    public void setReorderThreshold(int reorderThreshold) { this.reorderThreshold = reorderThreshold; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
}
