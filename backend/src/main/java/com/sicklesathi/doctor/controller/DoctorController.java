package com.sicklesathi.doctor.controller;

import com.sicklesathi.doctor.dto.DoctorDtos.*;
import com.sicklesathi.doctor.service.DoctorPortalService;
import java.security.Principal;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * REST controller for the SickleSathi Doctor Portal.
 * Every endpoint requires role DOCTOR per the shared contract.
 */
@RestController
@RequestMapping("/api")
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorController {

    private final DoctorPortalService service;

    public DoctorController(DoctorPortalService service) {
        this.service = service;
    }

    @GetMapping("/doctor/overview")
    public DoctorOverviewResponse getOverview(
        @RequestParam(required = false) String district,
        @RequestParam(required = false) String phc,
        @RequestParam(required = false) String village
    ) {
        return service.getOverview(district, phc, village);
    }

    @GetMapping("/doctor/analytics")
    public DoctorAnalyticsResponse getAnalytics(
        @RequestParam(required = false) String district,
        @RequestParam(required = false) String phc,
        @RequestParam(required = false) String village
    ) {
        return service.getAnalytics(district, phc, village);
    }

    @GetMapping("/doctor/referrals")
    public List<ReferralViewDto> getReferrals(
        @RequestParam(required = false) String status,
        @RequestParam(required = false) Boolean escalated,
        @RequestParam(required = false) String district,
        @RequestParam(required = false) String phc,
        @RequestParam(required = false) String village
    ) {
        return service.getReferrals(status, escalated, district, phc, village);
    }

    @GetMapping("/doctor/patients")
    public PagedResponseDto<DoctorPatientRowDto> getPatients(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String district,
        @RequestParam(required = false) String phc,
        @RequestParam(required = false) String village,
        @RequestParam(required = false) String riskLevel,
        @RequestParam(required = false) Boolean isPregnant,
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        return service.getPatients(search, district, phc, village, riskLevel, isPregnant, page, size);
    }

    @GetMapping("/patients/{id}/handover")
    public PatientHandoverResponse getPatientHandover(@PathVariable String id) {
        return service.getPatientHandover(id);
    }

    @GetMapping("/rules")
    public RulesResponse getRules() {
        return service.getRules();
    }

    @PutMapping("/rules")
    public RulesResponse updateRules(@RequestBody UpdateRulesRequest request, Principal principal) {
        String actor = principal != null ? principal.getName() : "doctor";
        return service.updateRules(request, actor);
    }
}
