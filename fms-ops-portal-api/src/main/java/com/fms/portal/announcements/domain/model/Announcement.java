package com.fms.portal.announcements.domain.model;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.shared.domain.DomainException;

import java.time.Instant;
import java.util.UUID;

public class Announcement {

    private final UUID id;
    private final String title;
    private final String body;
    private final String priority;
    private final String category;
    private final String scope;
    private final String targetAreaCode;
    private final String referenceText;
    private boolean pinned;
    private final boolean requireAck;
    private final UUID authorId;
    private final Instant createdAt;
    private Instant updatedAt;

    public Announcement(
            UUID id,
            String title,
            String body,
            String priority,
            String category,
            String scope,
            String targetAreaCode,
            String referenceText,
            boolean pinned,
            boolean requireAck,
            UUID authorId,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = id;
        this.title = title;
        this.body = body;
        this.priority = priority;
        this.category = category;
        this.scope = scope;
        this.targetAreaCode = targetAreaCode;
        this.referenceText = referenceText;
        this.pinned = pinned;
        this.requireAck = requireAck;
        this.authorId = authorId;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public static void requireLeader(Member actor) {
        if (actor == null || actor.getRole() != Role.LEADER) {
            throw DomainException.forbidden(
                    "LEADER_ONLY",
                    "Unicamente el rol LEADER puede publicar, fijar o eliminar anuncios."
            );
        }
    }

    public static Announcement create(
            Member actor,
            String title,
            String body,
            String priority,
            String category,
            String scope,
            String referenceText,
            boolean pinned,
            boolean requireAck
    ) {
        requireLeader(actor);
        String normalizedScope = "AREA".equalsIgnoreCase(scope) ? "AREA" : "GLOBAL";
        String targetArea = "AREA".equals(normalizedScope) ? actor.getAreaCode().value() : null;
        Instant now = Instant.now();
        return new Announcement(
                UUID.randomUUID(),
                title.trim(),
                body.trim(),
                (priority == null || priority.isBlank()) ? "IMPORTANT" : priority.trim().toUpperCase(),
                (category == null || category.isBlank()) ? "DEPLOYMENT_WINDOW" : category.trim().toUpperCase(),
                normalizedScope,
                targetArea,
                referenceText == null ? null : referenceText.trim(),
                pinned,
                requireAck,
                actor.getId(),
                now,
                now
        );
    }

    public void togglePin(Member actor) {
        requireLeader(actor);
        this.pinned = !this.pinned;
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getPriority() { return priority; }
    public String getCategory() { return category; }
    public String getScope() { return scope; }
    public String getTargetAreaCode() { return targetAreaCode; }
    public String getReferenceText() { return referenceText; }
    public boolean isPinned() { return pinned; }
    public boolean isRequireAck() { return requireAck; }
    public UUID getAuthorId() { return authorId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
