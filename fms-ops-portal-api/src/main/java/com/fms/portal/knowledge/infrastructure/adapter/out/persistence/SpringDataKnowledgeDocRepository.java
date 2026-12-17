package com.fms.portal.knowledge.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpringDataKnowledgeDocRepository extends JpaRepository<KnowledgeDocJpaEntity, UUID> {
    List<KnowledgeDocJpaEntity> findAllByOrderByPinnedDescUpdatedAtDesc();
}
