package com.fms.portal.announcements.domain.model;

import java.time.Instant;
import java.util.UUID;

public record AnnouncementComment(
        UUID id,
        UUID announcementId,
        UUID authorId,
        String body,
        Instant createdAt
) {
    public static AnnouncementComment create(UUID announcementId, UUID authorId, String body) {
        return new AnnouncementComment(UUID.randomUUID(), announcementId, authorId, body.trim(), Instant.now());
    }
}
