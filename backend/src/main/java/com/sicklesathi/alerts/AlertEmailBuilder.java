package com.sicklesathi.alerts;

import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.RiskSnapshot;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Builds strictly de-identified email subjects and bodies for monitoring-agent alerts.
 * NEVER includes patient names, phone numbers, ABHA IDs, or genetic status.
 */
public final class AlertEmailBuilder {
    public static final String TRIGGER_RED_FLAG = "RED_FLAG";
    public static final String TRIGGER_ML_FLAG = "ML_FLAG";
    public static final String TRIGGER_ESCALATION = "ESCALATION";

    private AlertEmailBuilder() {}

    public record BuiltEmail(String subject, String body, String patientRef, String villageCode) {}

    public static String toVillageCode(String village) {
        if (village == null || village.isBlank()) return "VIL-UNK";
        String clean = village.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        if (clean.length() > 3) clean = clean.substring(0, 3);
        return "VIL-" + (clean.isEmpty() ? "UNK" : clean);
    }

    public static BuiltEmail build(
            Patient patient,
            RiskSnapshot snapshot,
            String triggerType,
            String portalBaseUrl,
            Instant timestamp
    ) {
        String ref = (patient.getSyntheticId() != null && !patient.getSyntheticId().isBlank())
                ? patient.getSyntheticId().trim()
                : "SYN-UNKNOWN";
        String villageCode = toVillageCode(patient.getVillage());
        String baseUrl = (portalBaseUrl == null || portalBaseUrl.isBlank())
                ? "http://localhost:5174"
                : portalBaseUrl.replaceAll("/+$", "");
        String patientLink = baseUrl + "/handover?patient=" + patient.getId();
        String ts = (timestamp != null ? timestamp : Instant.now()).toString();
        String level = snapshot.getLevel() != null ? snapshot.getLevel().name() : "LOW";

        boolean isRed = TRIGGER_RED_FLAG.equals(triggerType);
        boolean isEsc = TRIGGER_ESCALATION.equals(triggerType);
        String subject = isEsc
                ? "[SickleSathi] Escalation: patient " + ref + " unacknowledged"
                : (isRed
                ? "[SickleSathi] Urgent: patient " + ref + " needs review"
                : "[SickleSathi] Review recommended: patient " + ref);

        StringBuilder body = new StringBuilder();
        body.append("SickleSathi Decision-Support Alert (De-identified)\n");
        body.append("==================================================\n");
        body.append("Patient Ref: ").append(ref).append('\n');
        body.append("Village Code: ").append(villageCode).append('\n');
        body.append("Rule Risk Level: ").append(level).append('\n');
        body.append("Trigger: ").append(triggerType).append('\n');
        body.append("Time (UTC): ").append(ts).append('\n');

        if (isRed) {
            body.append("Action: Refer Immediately\n");
            List<String> rf = snapshot.getRedFlagReasons();
            if (rf != null && !rf.isEmpty()) {
                body.append("Rule Reasons: ").append(String.join("; ", rf)).append('\n');
            }
        } else if (isEsc) {
            body.append("Action: Escalation — alert remained unacknowledged past referralEscalationHours. Please review immediately.\n");
            if (snapshot.getSummaryReason() != null && !snapshot.getSummaryReason().isBlank()) {
                body.append("Rule Reasons: ").append(snapshot.getSummaryReason()).append('\n');
            }
        } else {
            body.append("Note: Experimental model flag, clinical review recommended (rule level is unchanged and final; not an emergency by itself).\n");
            if (snapshot.getSummaryReason() != null && !snapshot.getSummaryReason().isBlank()) {
                body.append("Rule Summary: ").append(snapshot.getSummaryReason()).append('\n');
            }
        }

        if (snapshot.getMlSecondOpinion() != null) {
            long pct = Math.round(snapshot.getMlSecondOpinion().getProbability() * 100);
            body.append("ML Flag: Experimental model flag, clinical review recommended (")
                    .append(pct).append("% synthetic model estimate)\n");
        }

        body.append("\nOpen patient record (login required): ").append(patientLink).append('\n');
        body.append("\nDecision-support only. Not a diagnosis or prescription. No patient name, phone, or genetic status is included.\n");

        return new BuiltEmail(subject, body.toString(), ref, villageCode);
    }
}
