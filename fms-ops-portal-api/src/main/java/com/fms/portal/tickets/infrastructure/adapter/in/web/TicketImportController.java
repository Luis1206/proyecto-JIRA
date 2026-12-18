package com.fms.portal.tickets.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.application.service.TicketImportService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tickets")
public class TicketImportController {

    private final TicketImportService importService;

    public TicketImportController(TicketImportService importService) {
        this.importService = importService;
    }

    public record RouteTicketRequest(@NotBlank String areaCode) {}

    @GetMapping("/inbox")
    public Map<String, List<TicketImportService.InboxTicketView>> listInbox() {
        return Map.of("tickets", importService.listInbox());
    }

    @PostMapping("/imports/preview")
    public TicketImportService.ImportPreviewResult preview(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "encoding", defaultValue = "utf-8") String encoding
    ) {
        try {
            return importService.previewImport(file.getOriginalFilename(), file.getInputStream(), encoding);
        } catch (IOException e) {
            throw DomainException.badRequest("FILE_READ_ERROR", "No se pudo leer el archivo subido.");
        }
    }

    @PostMapping("/imports/confirm")
    public TicketImportService.ImportConfirmResult confirm(
            @AuthenticationPrincipal Member actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "encoding", defaultValue = "utf-8") String encoding
    ) {
        try {
            return importService.confirmImport(actor, file.getOriginalFilename(), file.getInputStream(), encoding);
        } catch (IOException e) {
            throw DomainException.badRequest("FILE_READ_ERROR", "No se pudo leer el archivo subido.");
        }
    }

    @PostMapping("/{ticketId}/route")
    public Map<String, List<String>> routeToArea(
            @AuthenticationPrincipal Member actor,
            @PathVariable UUID ticketId,
            @Valid @RequestBody RouteTicketRequest request
    ) {
        List<String> assignedAreas = importService.routeTicketToArea(actor, ticketId, AreaCode.of(request.areaCode()));
        return Map.of("assignedAreas", assignedAreas);
    }
}
