package com.fms.portal.announcements.infrastructure.adapter.in.web;

import com.fms.portal.announcements.application.service.AnnouncementService;
import com.fms.portal.identity.domain.model.Member;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/announcements")
public class AnnouncementController {

    private final AnnouncementService announcementService;

    public AnnouncementController(AnnouncementService announcementService) {
        this.announcementService = announcementService;
    }

    public record CreateAnnouncementRequest(
            @NotBlank String title,
            @NotBlank String body,
            String priority,
            String category,
            String scope,
            String referenceText,
            boolean pinned,
            boolean requireAck
    ) {}

    public record ReactionRequest(@NotBlank String reactionKey) {}
    public record CommentRequest(@NotBlank String body) {}

    @GetMapping
    public Map<String, List<AnnouncementService.AnnouncementView>> listAll() {
        return Map.of("announcements", announcementService.listAll());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('LEADER')")
    public AnnouncementService.AnnouncementView create(
            @AuthenticationPrincipal Member actor,
            @Valid @RequestBody CreateAnnouncementRequest req
    ) {
        return announcementService.create(
                actor, req.title(), req.body(), req.priority(), req.category(),
                req.scope(), req.referenceText(), req.pinned(), req.requireAck()
        );
    }

    @PatchMapping("/{id}/pin")
    @PreAuthorize("hasRole('LEADER')")
    public Map<String, Boolean> togglePin(@AuthenticationPrincipal Member actor, @PathVariable UUID id) {
        announcementService.togglePin(actor, id);
        return Map.of("ok", true);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('LEADER')")
    public Map<String, Boolean> delete(@AuthenticationPrincipal Member actor, @PathVariable UUID id) {
        announcementService.delete(actor, id);
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/read")
    public Map<String, Boolean> confirmRead(@AuthenticationPrincipal Member actor, @PathVariable UUID id) {
        announcementService.confirmRead(actor, id);
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/reactions")
    public Map<String, Boolean> toggleReaction(
            @AuthenticationPrincipal Member actor,
            @PathVariable UUID id,
            @Valid @RequestBody ReactionRequest req
    ) {
        announcementService.toggleReaction(actor, id, req.reactionKey());
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public AnnouncementService.CommentView addComment(
            @AuthenticationPrincipal Member actor,
            @PathVariable UUID id,
            @Valid @RequestBody CommentRequest req
    ) {
        return announcementService.addComment(actor, id, req.body());
    }
}
