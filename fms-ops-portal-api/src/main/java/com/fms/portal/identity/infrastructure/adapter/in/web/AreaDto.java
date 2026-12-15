package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Area;

public record AreaDto(
        String code,
        String name,
        boolean active
) {
    public static AreaDto from(Area area) {
        return new AreaDto(area.code().value(), area.name(), area.active());
    }
}
