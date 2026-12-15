package com.fms.portal.identity.domain.port.out;

import com.fms.portal.identity.domain.model.MemberSession;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface SessionRepositoryPort {
    Optional<MemberSession> findByTokenHash(String tokenHash);
    MemberSession save(MemberSession session);
    void deleteByTokenHash(String tokenHash);
    void deleteAllByMemberId(UUID memberId);
    void deleteExpiredBefore(Instant cutoff);
}
