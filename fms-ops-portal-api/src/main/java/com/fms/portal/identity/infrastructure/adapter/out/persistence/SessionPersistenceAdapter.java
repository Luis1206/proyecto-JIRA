package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import com.fms.portal.identity.domain.model.MemberSession;
import com.fms.portal.identity.domain.port.out.SessionRepositoryPort;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Component
public class SessionPersistenceAdapter implements SessionRepositoryPort {

    private final SpringDataSessionRepository repository;

    public SessionPersistenceAdapter(SpringDataSessionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Optional<MemberSession> findByTokenHash(String tokenHash) {
        return repository.findById(tokenHash)
                .map(e -> new MemberSession(e.getTokenHash(), e.getMemberId(), e.getExpiresAt(), e.getCreatedAt()));
    }

    @Override
    public MemberSession save(MemberSession session) {
        MemberSessionJpaEntity entity = new MemberSessionJpaEntity(
                session.tokenHash(),
                session.memberId(),
                session.expiresAt(),
                session.createdAt()
        );
        MemberSessionJpaEntity saved = repository.save(entity);
        return new MemberSession(saved.getTokenHash(), saved.getMemberId(), saved.getExpiresAt(), saved.getCreatedAt());
    }

    @Override
    public void deleteByTokenHash(String tokenHash) {
        repository.deleteById(tokenHash);
    }

    @Override
    public void deleteAllByMemberId(UUID memberId) {
        repository.deleteAllByMemberId(memberId);
    }

    @Override
    public void deleteExpiredBefore(Instant cutoff) {
        repository.deleteByExpiresAtBefore(cutoff);
    }
}
