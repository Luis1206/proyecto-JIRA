package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpringDataWorkRequestRepository extends JpaRepository<WorkRequestJpaEntity, UUID> {
    List<WorkRequestJpaEntity> findByAreaCodeAndSectionOrderByUpdatedAtDesc(String areaCode, String section);
    List<WorkRequestJpaEntity> findByAreaCodeOrderByUpdatedAtDesc(String areaCode);
}
