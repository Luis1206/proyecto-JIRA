package com.fms.portal.identity.domain.port.out;

import com.fms.portal.identity.domain.model.Member;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MemberRepositoryPort {
    Optional<Member> findById(UUID id);
    Optional<Member> findByUsername(String username);
    List<Member> findAll();
    boolean existsByUsername(String username);
    long count();
    Member save(Member member);
}
