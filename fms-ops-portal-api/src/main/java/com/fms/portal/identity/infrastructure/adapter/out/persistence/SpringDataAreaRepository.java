package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SpringDataAreaRepository extends JpaRepository<AreaJpaEntity, String> {
    List<AreaJpaEntity> findByActiveTrueOrderByCodeAsc();
}
