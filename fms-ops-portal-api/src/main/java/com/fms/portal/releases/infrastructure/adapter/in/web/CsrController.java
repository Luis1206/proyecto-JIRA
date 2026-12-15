package com.fms.portal.releases.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.releases.application.service.CsrService;
import com.fms.portal.releases.domain.port.out.GitLabClientPort;
import com.fms.portal.shared.domain.AreaCode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/areas/{areaCode}")
public class CsrController {

    private final CsrService csrService;

    public CsrController(CsrService csrService) {
        this.csrService = csrService;
    }

    public record SaveCsrRequest(
            @NotBlank String csrNumber,
            @NotBlank String title,
            String description,
            String status,
            List<UUID> ticketIds,
            List<UUID> workRequestIds
    ) {}

    public record SaveGitLabCredentialRequest(
            @NotBlank String projectCode,
            @NotBlank String baseUrl,
            @NotBlank String projectPath,
            @NotBlank String token
    ) {}

    @GetMapping("/csrs")
    public Map<String, List<CsrService.CsrView>> listCsrs(@PathVariable String areaCode) {
        return Map.of("csrs", csrService.listByArea(AreaCode.of(areaCode)));
    }

    @PostMapping("/csrs")
    @ResponseStatus(HttpStatus.CREATED)
    public CsrService.CsrView saveCsr(
            Authentication authentication,
            @PathVariable String areaCode,
            @Valid @RequestBody SaveCsrRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return csrService.saveCsr(
                actor, AreaCode.of(areaCode), req.csrNumber(), req.title(),
                req.description(), req.status(), req.ticketIds(), req.workRequestIds()
        );
    }

    @GetMapping("/gitlab/credentials")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public Map<String, List<CsrService.GitLabCredentialStatusView>> listCredentials(@PathVariable String areaCode) {
        return Map.of("credentials", csrService.listGitLabCredentials(AreaCode.of(areaCode)));
    }

    @PutMapping("/gitlab/credentials")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public CsrService.GitLabCredentialStatusView saveCredential(
            @PathVariable String areaCode,
            @Valid @RequestBody SaveGitLabCredentialRequest req
    ) {
        return csrService.saveGitLabCredential(
                AreaCode.of(areaCode), req.projectCode(), req.baseUrl(), req.projectPath(), req.token()
        );
    }

    @PostMapping("/gitlab/preview")
    public Map<String, List<GitLabClientPort.GitLabCsrPreviewItem>> previewGitLab(
            @PathVariable String areaCode,
            @RequestParam(defaultValue = "OP") String projectCode
    ) {
        return Map.of("items", csrService.previewGitLab(AreaCode.of(areaCode), projectCode));
    }
}
