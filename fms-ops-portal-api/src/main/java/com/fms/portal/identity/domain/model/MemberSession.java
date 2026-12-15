package com.fms.portal.identity.domain.model;

import java.time.Instant;
import java.util.UUID;

public record MemberSession(
        String tokenHash,
        UUID memberId,
        Instant expiresAt,
        Instant createdAt
) {
    public boolean isExpired(Instant now) {
        return !expiresAt.isAfter(now);
    }
}
