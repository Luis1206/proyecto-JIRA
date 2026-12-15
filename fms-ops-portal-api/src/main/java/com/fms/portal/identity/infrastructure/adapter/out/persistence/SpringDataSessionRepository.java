package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.UUID;

public interface SpringDataSessionRepository extends JpaRepository<MemberSessionJpaEntity, String> {
    void deleteAllByMemberId(UUID memberId);
    void deleteByExpiresAtBefore(Instant cutoff);
}
