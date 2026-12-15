package com.fms.portal.releases.domain.model;

import com.fms.portal.shared.domain.AreaCode;

import java.time.Instant;
import java.util.UUID;

public record WorkRequestStatusChangedEvent(
        UUID workRequestId,
        AreaCode areaCode,
        String section,
        String fromStatus,
        String toStatus,
        UUID actorId,
        Instant occurredAt
) {}
