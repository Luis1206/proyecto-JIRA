package com.fms.portal.knowledge.infrastructure.adapter.out.persistence;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fms.portal.knowledge.domain.model.KnowledgeDocument;
import com.fms.portal.knowledge.domain.port.out.KnowledgeDocRepositoryPort;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
public class KnowledgeDocPersistenceAdapter implements KnowledgeDocRepositoryPort {

    private final SpringDataKnowledgeDocRepository repository;
    private final ObjectMapper objectMapper;

    public KnowledgeDocPersistenceAdapter(SpringDataKnowledgeDocRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Override
    public List<KnowledgeDocument> findAllOrdered() {
        return repository.findAllByOrderByPinnedDescUpdatedAtDesc().stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<KnowledgeDocument> findById(UUID id) {
        return repository.findById(id).map(this::toDomain);
    }

    @Override
    public boolean existsById(UUID id) {
        return repository.existsById(id);
    }

    @Override
    public KnowledgeDocument save(KnowledgeDocument doc) {
        KnowledgeDocJpaEntity entity = new KnowledgeDocJpaEntity(
                doc.getId(),
                doc.getAreaCode(),
                doc.getCategory(),
                doc.getTitle(),
                doc.getSummary(),
                doc.getFileType(),
                doc.getFileName(),
                doc.getCurrentVersion(),
                doc.isEssential(),
                doc.isPinned(),
                writeSections(doc.getSections()),
                doc.getCreatedBy(),
                doc.getCreatedAt(),
                doc.getUpdatedAt()
        );
        return toDomain(repository.save(entity));
    }

    @Override
    public void deleteById(UUID id) {
        repository.deleteById(id);
    }

    private KnowledgeDocument toDomain(KnowledgeDocJpaEntity e) {
        return new KnowledgeDocument(
                e.getId(),
                e.getAreaCode(),
                e.getCategory(),
                e.getTitle(),
                e.getSummary(),
                e.getFileType(),
                e.getFileName(),
                e.getCurrentVersion(),
                e.isEssential(),
                e.isPinned(),
                readSections(e.getSectionsJson()),
                e.getCreatedBy(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }

    private String writeSections(List<String> sections) {
        try {
            return objectMapper.writeValueAsString(sections == null ? List.of() : sections);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> readSections(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
