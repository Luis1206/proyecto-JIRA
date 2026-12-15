package com.fms.portal.identity.domain.model;

import com.fms.portal.shared.domain.AreaCode;

import java.time.Instant;

public record Area(
        AreaCode code,
        String name,
        boolean active,
        Instant createdAt
) {}
