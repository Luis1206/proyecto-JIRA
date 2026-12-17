package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MemberDto(
        UUID id,
        String username,
        String displayName,
        Role role,
        String areaCode,
        List<String> areaCodes,
        boolean mustChangePassword,
        boolean active,
        Instant createdAt
) {
    public static MemberDto from(Member m) {
        return new MemberDto(
                m.getId(),
                m.getUsername(),
                m.getDisplayName(),
                m.getRole(),
                m.getAreaCode().value(),
                m.getAreaCodes().stream().map(a -> a.value()).toList(),
                m.isMustChangePassword(),
                m.isActive(),
                m.getCreatedAt()
        );
    }
}
