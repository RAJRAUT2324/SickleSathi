package com.sicklesathi.alerts;

import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.Notification;
import com.sicklesathi.common.repository.NotificationRepository;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.service.AuditService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api")
public class AlertLogController {

    private final NotificationRepository notificationRepository;
    private final MonitoringAgentService monitoringAgentService;
    private final AuditService auditService;

    public AlertLogController(
            NotificationRepository notificationRepository,
            MonitoringAgentService monitoringAgentService,
            AuditService auditService
    ) {
        this.notificationRepository = notificationRepository;
        this.monitoringAgentService = monitoringAgentService;
        this.auditService = auditService;
    }

    @GetMapping("/alert-logs")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN','PHC_NURSE')")
    public List<Notification> listAlertLogs() {
        return notificationRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(n -> "EMAIL".equalsIgnoreCase(n.getChannel()))
                .toList();
    }

    @GetMapping("/notifications/me")
    @PreAuthorize("isAuthenticated()")
    public List<Notification> listMyNotifications(@AuthenticationPrincipal AuthenticatedUser actor) {
        if (actor != null && "ASHA".equals(actor.role())) {
            return notificationRepository.findByUserIdOrderByCreatedAtDesc(actor.username());
        }
        return notificationRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/alert-logs/run-once")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    public MonitoringAgentService.ScanSummary triggerScan() {
        return monitoringAgentService.runOnce(Instant.now());
    }

    @PatchMapping("/alert-logs/{id}/acknowledge")
    @PreAuthorize("isAuthenticated()")
    public Notification acknowledgeAlertLog(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALERT_LOG_NOT_FOUND", "Alert log not found"));
        n.setAcknowledgedBy(actor != null ? actor.username() : "system");
        n.setAcknowledgedAt(Instant.now());
        if (!"SENT".equals(n.getStatus()) && !"DRY_RUN_LOGGED".equals(n.getStatus())) {
            n.setStatus("ACKNOWLEDGED");
        }
        Notification saved = notificationRepository.save(n);
        auditService.log(actor != null ? actor.userId() : "system", "ACKNOWLEDGE_ALERT_LOG", "notifications", saved.getId(),
                "ref=" + saved.getPatientRef());
        return saved;
    }
}
