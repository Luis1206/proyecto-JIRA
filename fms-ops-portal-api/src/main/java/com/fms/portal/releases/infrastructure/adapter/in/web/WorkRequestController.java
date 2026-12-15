package com.fms.portal.releases.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.releases.application.service.WorkRequestService;
import com.fms.portal.shared.domain.AreaCode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class WorkRequestController {

    private final WorkRequestService workRequestService;

    public WorkRequestController(WorkRequestService workRequestService) {
        this.workRequestService = workRequestService;
    }

    public record CreateWorkRequest(
            @NotBlank String section,
            String code,
            @NotBlank String title,
            String notes
    ) {}

    public record UpdateWorkRequestStatus(
            @NotBlank String status,
            String notes
    ) {}

    @GetMapping("/areas/{areaCode}/work-requests")
    public Map<String, List<WorkRequestService.WorkRequestView>> list(
            @PathVariable String areaCode,
            @RequestParam String section
    ) {
        return Map.of("requests", workRequestService.list(AreaCode.of(areaCode), section));
    }

    @PostMapping("/areas/{areaCode}/work-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkRequestService.WorkRequestView create(
            Authentication authentication,
            @PathVariable String areaCode,
            @Valid @RequestBody CreateWorkRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workRequestService.create(actor, AreaCode.of(areaCode), req.section(), req.code(), req.title(), req.notes());
    }

    @PatchMapping("/work-requests/{id}/status")
    public WorkRequestService.WorkRequestView updateStatus(
            Authentication authentication,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateWorkRequestStatus req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workRequestService.updateStatus(actor, id, req.status(), req.notes());
    }
}
