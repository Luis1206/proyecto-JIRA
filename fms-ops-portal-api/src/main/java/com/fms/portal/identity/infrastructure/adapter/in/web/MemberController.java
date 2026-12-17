package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.MemberManagementUseCase;
import com.fms.portal.shared.domain.AreaCode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/members")
public class MemberController {

    private final MemberManagementUseCase memberManagement;

    public MemberController(MemberManagementUseCase memberManagement) {
        this.memberManagement = memberManagement;
    }

    public record CreateMemberRequest(
            @NotBlank(message = "El usuario es obligatorio") String username,
            @NotBlank(message = "El nombre visible es obligatorio") String displayName,
            @NotBlank(message = "La contrasena inicial es obligatoria") String password,
            @NotNull(message = "El rol es obligatorio") Role role,
            String areaCode,
            List<String> areaCodes
    ) {}

    public record UpdateMemberRequest(
            String displayName,
            Role role,
            String areaCode,
            List<String> areaCodes,
            Boolean active
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "La nueva contrasena es obligatoria") String newPassword
    ) {}

    @GetMapping
    public Map<String, List<MemberDto>> list(Authentication authentication) {
        Member actor = (Member) authentication.getPrincipal();
        List<MemberDto> members = memberManagement.listMembers(actor).stream()
                .map(MemberDto::from)
                .toList();
        return Map.of("members", members);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public MemberDto create(Authentication authentication, @Valid @RequestBody CreateMemberRequest request) {
        Member actor = (Member) authentication.getPrincipal();
        List<AreaCode> codes = (request.areaCodes() != null && !request.areaCodes().isEmpty())
                ? request.areaCodes().stream().map(AreaCode::of).toList()
                : (request.areaCode() != null && !request.areaCode().isBlank()
                        ? List.of(AreaCode.of(request.areaCode()))
                        : List.of());
        AreaCode primary = codes.isEmpty() ? null : codes.get(0);
        Member created = memberManagement.createMember(
                actor,
                new MemberManagementUseCase.CreateMemberCommand(
                        request.username(),
                        request.displayName(),
                        request.password(),
                        request.role(),
                        primary,
                        codes
                )
        );
        return MemberDto.from(created);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public MemberDto update(
            Authentication authentication,
            @PathVariable UUID id,
            @RequestBody UpdateMemberRequest request
    ) {
        Member actor = (Member) authentication.getPrincipal();
        List<AreaCode> codes = (request.areaCodes() != null && !request.areaCodes().isEmpty())
                ? request.areaCodes().stream().map(AreaCode::of).toList()
                : (request.areaCode() != null && !request.areaCode().isBlank()
                        ? List.of(AreaCode.of(request.areaCode()))
                        : null);
        AreaCode primary = (codes != null && !codes.isEmpty()) ? codes.get(0) : null;
        Member updated = memberManagement.updateMember(
                actor,
                id,
                new MemberManagementUseCase.UpdateMemberCommand(
                        request.displayName(),
                        request.role(),
                        primary,
                        codes,
                        request.active()
                )
        );
        return MemberDto.from(updated);
    }

    @PostMapping("/{id}/password")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEADER')")
    public Map<String, Boolean> resetPassword(
            Authentication authentication,
            @PathVariable UUID id,
            @Valid @RequestBody ResetPasswordRequest request
    ) {
        Member actor = (Member) authentication.getPrincipal();
        memberManagement.resetMemberPassword(actor, id, request.newPassword());
        return Map.of("ok", true);
    }
}
