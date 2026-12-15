package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataMemberRepository extends JpaRepository<MemberJpaEntity, UUID> {
    Optional<MemberJpaEntity> findByUsername(String username);
    boolean existsByUsername(String username);
    List<MemberJpaEntity> findAllByOrderByUsernameAsc();
}
