package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
public class MemberPersistenceAdapter implements MemberRepositoryPort {

    private final SpringDataMemberRepository repository;

    public MemberPersistenceAdapter(SpringDataMemberRepository repository) {
        this.repository = repository;
    }

    @Override
    public Optional<Member> findById(UUID id) {
        return repository.findById(id).map(this::toDomain);
    }

    @Override
    public Optional<Member> findByUsername(String username) {
        return repository.findByUsername(username).map(this::toDomain);
    }

    @Override
    public List<Member> findAll() {
        return repository.findAllByOrderByUsernameAsc().stream().map(this::toDomain).toList();
    }

    @Override
    public boolean existsByUsername(String username) {
        return repository.existsByUsername(username);
    }

    @Override
    public long count() {
        return repository.count();
    }

    @Override
    public Member save(Member member) {
        MemberJpaEntity entity = new MemberJpaEntity(
                member.getId(),
                member.getUsername(),
                member.getDisplayName(),
                member.getPasswordHash(),
                member.getRole().name(),
                member.getAreaCode().value(),
                member.isMustChangePassword(),
                member.isActive(),
                member.getCreatedAt(),
                member.getUpdatedAt()
        );
        return toDomain(repository.save(entity));
    }

    private Member toDomain(MemberJpaEntity e) {
        return new Member(
                e.getId(),
                e.getUsername(),
                e.getDisplayName(),
                e.getPasswordHash(),
                Role.valueOf(e.getRole()),
                AreaCode.of(e.getAreaCode()),
                e.isMustChangePassword(),
                e.isActive(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }
}
