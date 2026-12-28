package com.sicklesathi.asha.controller;

import com.sicklesathi.asha.dto.AshaDtos;
import com.sicklesathi.common.exception.ApiException;
import com.sicklesathi.common.model.Consent;
import com.sicklesathi.common.model.User;
import com.sicklesathi.common.repository.ConsentRepository;
import com.sicklesathi.common.repository.PatientRepository;
import com.sicklesathi.common.repository.UserRepository;
import com.sicklesathi.common.security.AuthenticatedUser;
import com.sicklesathi.common.security.JwtService;
import com.sicklesathi.common.service.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final ConsentRepository consentRepository;
    private final PatientRepository patientRepository;
    private final AuditService auditService;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            ConsentRepository consentRepository,
            PatientRepository patientRepository,
            AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.consentRepository = consentRepository;
        this.patientRepository = patientRepository;
        this.auditService = auditService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "UP",
                "service", "sicklesathi-backend",
                "disclaimer", "Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe."
        );
    }

    @PostMapping("/auth/login")
    public AshaDtos.LoginResponse login(@Valid @RequestBody AshaDtos.LoginRequest req) {
        User user = userRepository.findByUsername(req.username().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password");
        }

        String token = jwtService.generateToken(user);
        auditService.log(user.getId(), "LOGIN", "users", user.getId(), "User logged in: " + user.getUsername());

        return new AshaDtos.LoginResponse(
                token,
                user.getId(),
                user.getUsername(),
                user.getName(),
                user.getRole().name(),
                user.getVillage(),
                user.getPhc(),
                user.getDistrict(),
                user.getLanguage()
        );
    }

    @PostMapping("/consents")
    public Consent recordConsent(
            @Valid @RequestBody AshaDtos.ConsentRequest req,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        patientRepository.findById(req.patientId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Patient not found"));

        Consent consent = new Consent();
        consent.setPatientId(req.patientId());
        consent.setPurpose(req.purpose().trim().toUpperCase());
        consent.setGranted(req.granted());
        consent.setGrantedAt(Instant.now());
        consent.setRecordedBy(actor != null ? actor.username() : "system");
        Consent saved = consentRepository.save(consent);

        auditService.log(
                actor != null ? actor.userId() : "system",
                "RECORD_CONSENT",
                "consents",
                saved.getId(),
                "purpose=" + saved.getPurpose() + ", granted=" + saved.isGranted()
        );
        return saved;
    }
}
