package com.sicklesathi.platform;

import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.Patient;
import com.sicklesathi.common.model.PatientEvent;
import com.sicklesathi.common.model.TaskItem;
import com.sicklesathi.common.model.User;
import com.sicklesathi.common.repository.PatientEventRepository;
import com.sicklesathi.common.repository.PatientRepository;
import com.sicklesathi.common.repository.TaskRepository;
import com.sicklesathi.common.repository.UserRepository;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.service.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@RestController
@RequestMapping("/api")
public class ProfileAndVisitsController {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final PatientEventRepository eventRepository;
    private final TaskRepository taskRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public ProfileAndVisitsController(
            UserRepository userRepository,
            PatientRepository patientRepository,
            PatientEventRepository eventRepository,
            TaskRepository taskRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.eventRepository = eventRepository;
        this.taskRepository = taskRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public record ProfileResponse(
            String id,
            String username,
            String name,
            String role,
            String phone,
            String email,
            String language,
            boolean emailAlertsEnabled,
            String village,
            String phc,
            String district,
            String pendingVillage,
            String pendingPhc,
            long visitsDoneThisMonth,
            long patientsCoveredThisMonth
    ) {}

    public record UpdateProfileRequest(
            String name,
            String phone,
            String email,
            String language,
            Boolean emailAlertsEnabled,
            String requestedVillage,
            String requestedPhc
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, message = "New password must be at least 8 characters") String newPassword
    ) {}

    public record CreateDoctorVisitRequest(
            LocalDate visitDate,
            String visitType, // CLINIC_VISIT | TELECONSULT
            String clinicalSummary,
            String adviceNotes,
            LocalDate nextFollowUpDate,
            String condition
    ) {}

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ProfileResponse getMe(@AuthenticationPrincipal AuthenticatedUser actor) {
        User u = userRepository.findById(actor.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        return toProfileResponse(u);
    }

    @PutMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ProfileResponse updateMe(
            @RequestBody UpdateProfileRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        User u = userRepository.findById(actor.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        List<String> changed = new ArrayList<>();
        if (req.name() != null && !req.name().isBlank() && !req.name().trim().equals(u.getName())) {
            u.setName(req.name().trim());
            changed.add("name");
        }
        if (req.phone() != null && !req.phone().trim().equals(Objects.toString(u.getPhone(), ""))) {
            u.setPhone(req.phone().trim());
            changed.add("phone");
        }
        if (req.email() != null && !req.email().trim().equals(Objects.toString(u.getEmail(), ""))) {
            u.setEmail(req.email().trim());
            changed.add("email");
        }
        if (req.language() != null && List.of("en", "mr", "hi").contains(req.language().trim().toLowerCase(Locale.ROOT))) {
            u.setLanguage(req.language().trim().toLowerCase(Locale.ROOT));
            changed.add("language");
        }
        if (req.emailAlertsEnabled() != null && req.emailAlertsEnabled() != u.isEmailAlertsEnabled()) {
            u.setEmailAlertsEnabled(req.emailAlertsEnabled());
            changed.add("emailAlertsEnabled");
        }
        // Assigned village/PHC changes ALWAYS require admin approval
        boolean pendingReq = false;
        if (req.requestedVillage() != null && !req.requestedVillage().isBlank()
                && !req.requestedVillage().trim().equalsIgnoreCase(Objects.toString(u.getVillage(), ""))) {
            u.setPendingVillage(req.requestedVillage().trim());
            pendingReq = true;
            changed.add("pendingVillage");
        }
        if (req.requestedPhc() != null && !req.requestedPhc().isBlank()
                && !req.requestedPhc().trim().equalsIgnoreCase(Objects.toString(u.getPhc(), ""))) {
            u.setPendingPhc(req.requestedPhc().trim());
            pendingReq = true;
            changed.add("pendingPhc");
        }
        if (pendingReq) {
            u.setPendingApprovalAt(Instant.now());
        }

        User saved = userRepository.save(u);
        auditService.log(u.getId(), "UPDATE_PROFILE", "users", u.getId(), "fields=" + String.join(",", changed));
        return toProfileResponse(saved);
    }

    @PostMapping("/me/password")
    @PreAuthorize("isAuthenticated()")
    public Map<String, Object> changePassword(
            @Valid @RequestBody ChangePasswordRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        User u = userRepository.findById(actor.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        if (!passwordEncoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
        }
        u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(u);
        auditService.log(u.getId(), "CHANGE_PASSWORD", "users", u.getId(), "Password updated");
        return Map.of("updated", true, "message", "Password updated successfully.");
    }

    @PostMapping("/patients/{id}/visits")
    @PreAuthorize("hasRole('DOCTOR')")
    public Map<String, Object> addDoctorVisit(
            @PathVariable String id,
            @RequestBody CreateDoctorVisitRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        Patient p = patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        User doc = userRepository.findById(actor.userId()).orElse(null);
        String doctorName = doc != null && doc.getName() != null ? doc.getName() : actor.username();

        LocalDate vDate = req.visitDate() != null ? req.visitDate() : LocalDate.now();
        String vType = (req.visitType() != null && req.visitType().equalsIgnoreCase("TELECONSULT"))
                ? "TELECONSULT" : "CLINIC_VISIT";

        PatientEvent ev = new PatientEvent();
        ev.setPatientId(p.getId());
        ev.setType(PatientEvent.TYPE_DOCTOR_VISIT);
        ev.setEventDate(vDate);
        ev.setEnteredAt(Instant.now());
        ev.setRecordedBy(doctorName);
        ev.setRecordedByRole("DOCTOR");
        ev.setSource("DOCTOR_PORTAL");
        ev.setNotes(req.clinicalSummary() != null ? req.clinicalSummary().trim() : "");

        Map<String, Object> details = new LinkedHashMap<>();
        details.put("visitType", vType);
        details.put("doctorName", doctorName);
        if (req.adviceNotes() != null && !req.adviceNotes().isBlank()) {
            details.put("adviceNotes", req.adviceNotes().trim());
        }
        if (req.condition() != null && !req.condition().isBlank()) {
            details.put("condition", req.condition().trim());
        }
        if (req.nextFollowUpDate() != null) {
            details.put("nextFollowUpDate", req.nextFollowUpDate().toString());
        }
        ev.setDetails(details);

        PatientEvent saved = eventRepository.save(ev);

        // Update patient's lastVisitDate if newer
        if (p.getLastVisitDate() == null || vDate.isAfter(p.getLastVisitDate())) {
            p.setLastVisitDate(vDate);
            patientRepository.save(p);
        }

        // Create follow-up task for assigned ASHA when nextFollowUpDate is given
        TaskItem createdTask = null;
        if (req.nextFollowUpDate() != null) {
            TaskItem task = new TaskItem();
            task.setPatientId(p.getId());
            task.setType(TaskItem.TYPE_OVERDUE_VISIT);
            task.setDueDate(req.nextFollowUpDate());
            task.setStatus(TaskItem.Status.OPEN);
            task.setAssignedTo(p.getAssignedAsha() != null ? p.getAssignedAsha() : "asha1");
            task.setPriority("HIGH");
            task.setTitle("Doctor follow-up (Dr. " + doctorName + ")");
            task.setNotes(req.adviceNotes() != null && !req.adviceNotes().isBlank() ? req.adviceNotes().trim() : "Follow-up scheduled by doctor.");
            task.setCreatedAt(Instant.now());
            task.setUpdatedAt(Instant.now());
            createdTask = taskRepository.save(task);
        }

        auditService.log(actor.userId(), "ADD_DOCTOR_VISIT", "events", saved.getId(),
                "patientId=" + p.getId() + ", visitType=" + vType + ", nextFollowUp=" + req.nextFollowUpDate());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("visit", saved);
        out.put("followUpTask", createdTask);
        out.put("disclaimer", "Doctor advice (demo, not a legal prescription). No medicine doses.");
        return out;
    }

    @GetMapping("/patients/{id}/visits")
    @PreAuthorize("hasAnyRole('ASHA','PHC_NURSE','DOCTOR','ADMIN')")
    public List<PatientEvent> listPatientVisits(@PathVariable String id) {
        patientRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));
        return eventRepository.findByPatientIdOrderByEventDateDescEnteredAtDesc(id).stream()
                .filter(e -> PatientEvent.TYPE_VISIT.equalsIgnoreCase(e.getType())
                        || PatientEvent.TYPE_DOCTOR_VISIT.equalsIgnoreCase(e.getType()))
                .toList();
    }

    private ProfileResponse toProfileResponse(User u) {
        YearMonth ym = YearMonth.now();
        LocalDate monthStart = ym.atDay(1);
        long visitsThisMonth = 0;
        Set<String> patientsCovered = new HashSet<>();
        for (PatientEvent e : eventRepository.findAll()) {
            if (e.getEventDate() != null && !e.getEventDate().isBefore(monthStart)
                    && (u.getUsername().equalsIgnoreCase(e.getRecordedBy()) || u.getName().equalsIgnoreCase(e.getRecordedBy()))) {
                if (PatientEvent.TYPE_VISIT.equalsIgnoreCase(e.getType()) || PatientEvent.TYPE_DOCTOR_VISIT.equalsIgnoreCase(e.getType())) {
                    visitsThisMonth++;
                }
                if (e.getPatientId() != null) patientsCovered.add(e.getPatientId());
            }
        }
        return new ProfileResponse(
                u.getId(), u.getUsername(), u.getName(), u.getRole().name(),
                u.getPhone(), u.getEmail(), u.getLanguage(), u.isEmailAlertsEnabled(),
                u.getVillage(), u.getPhc(), u.getDistrict(),
                u.getPendingVillage(), u.getPendingPhc(),
                visitsThisMonth, patientsCovered.size()
        );
    }
}
