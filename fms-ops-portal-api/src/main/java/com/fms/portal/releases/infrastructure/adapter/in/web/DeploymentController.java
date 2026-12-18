package com.fms.portal.releases.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.releases.application.service.DeploymentService;
import com.fms.portal.releases.application.service.ReleaseNotesExportService;
import com.fms.portal.shared.domain.AreaCode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class DeploymentController {

    private static final MediaType DOCX_MEDIA_TYPE = MediaType.parseMediaType(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private final DeploymentService deploymentService;
    private final ReleaseNotesExportService releaseNotesExportService;

    public DeploymentController(
            DeploymentService deploymentService,
            ReleaseNotesExportService releaseNotesExportService
    ) {
        this.deploymentService = deploymentService;
        this.releaseNotesExportService = releaseNotesExportService;
    }

    public record CreateDeploymentRequest(
            @NotBlank String version,
            @NotBlank String environment,
            String description,
            LocalDate plannedDate,
            List<UUID> csrIds
    ) {}

    public record UpdateDeploymentStatusRequest(@NotBlank String status) {}

    @GetMapping("/areas/{areaCode}/deployments")
    public Map<String, List<DeploymentService.DeploymentView>> list(@PathVariable String areaCode) {
        return Map.of("deployments", deploymentService.listByArea(AreaCode.of(areaCode)));
    }

    @PostMapping("/areas/{areaCode}/deployments")
    @ResponseStatus(HttpStatus.CREATED)
    public DeploymentService.DeploymentView create(
            @AuthenticationPrincipal Member actor,
            @PathVariable String areaCode,
            @Valid @RequestBody CreateDeploymentRequest req
    ) {
        return deploymentService.create(
                actor, AreaCode.of(areaCode), req.version(), req.environment(),
                req.description(), req.plannedDate(), req.csrIds()
        );
    }

    @PatchMapping("/deployments/{deploymentId}/checklist/{itemId}/toggle")
    public DeploymentService.DeploymentView toggleChecklist(
            @AuthenticationPrincipal Member actor,
            @PathVariable UUID deploymentId,
            @PathVariable UUID itemId
    ) {
        return deploymentService.toggleChecklistItem(actor, deploymentId, itemId);
    }

    @PatchMapping("/deployments/{deploymentId}/status")
    public DeploymentService.DeploymentView updateStatus(
            @PathVariable UUID deploymentId,
            @Valid @RequestBody UpdateDeploymentStatusRequest req
    ) {
        return deploymentService.updateStatus(deploymentId, req.status());
    }

    @PostMapping("/deployments/{deploymentId}/release-notes/docx")
    public ResponseEntity<byte[]> downloadReleaseNotes(
            @PathVariable UUID deploymentId,
            @RequestBody(required = false) ReleaseNotesExportService.ReleaseNotesOptions options
    ) {
        ReleaseNotesExportService.ReleaseNotesOptions effective = options != null
                ? options
                : new ReleaseNotesExportService.ReleaseNotesOptions(true, true, true, true, true, "");
        byte[] bytes = releaseNotesExportService.generateReleaseNotesDocx(deploymentId, effective);
        return ResponseEntity.ok()
                .contentType(DOCX_MEDIA_TYPE)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ReleaseNotes_" + deploymentId + ".docx\"")
                .body(bytes);
    }
}
