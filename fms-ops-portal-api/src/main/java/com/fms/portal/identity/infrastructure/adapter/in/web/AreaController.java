package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.in.AreaUseCase;
import com.fms.portal.shared.domain.AreaCode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/areas")
public class AreaController {

    private final AreaUseCase areaUseCase;

    public AreaController(AreaUseCase areaUseCase) {
        this.areaUseCase = areaUseCase;
    }

    public record CreateAreaRequest(
            @NotBlank(message = "El codigo de area es obligatorio") String code,
            @NotBlank(message = "El nombre del area es obligatorio") String name
    ) {}

    @GetMapping
    public Map<String, List<AreaDto>> listActive() {
        List<AreaDto> areas = areaUseCase.listActiveAreas().stream()
                .map(AreaDto::from)
                .toList();
        return Map.of("areas", areas);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public AreaDto create(Authentication authentication, @Valid @RequestBody CreateAreaRequest request) {
        Member actor = (Member) authentication.getPrincipal();
        return AreaDto.from(areaUseCase.createArea(actor, AreaCode.of(request.code()), request.name()));
    }
}
