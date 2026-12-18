package com.fms.portal.knowledge.domain.port.out;

import com.fms.portal.knowledge.domain.model.KnowledgeDocument;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface KnowledgeDocRepositoryPort {

    List<KnowledgeDocument> findAllOrdered();

    Optional<KnowledgeDocument> findById(UUID id);

    boolean existsById(UUID id);

    KnowledgeDocument save(KnowledgeDocument document);

    void deleteById(UUID id);
}
