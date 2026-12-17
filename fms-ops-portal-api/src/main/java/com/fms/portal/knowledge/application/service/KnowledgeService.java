package com.fms.portal.knowledge.application.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.knowledge.infrastructure.adapter.out.persistence.KnowledgeDocJpaEntity;
import com.fms.portal.knowledge.infrastructure.adapter.out.persistence.SpringDataKnowledgeDocRepository;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class KnowledgeService {

    public record KnowledgeDocView(
            UUID id,
            String areaCode,
            String category,
            String title,
            String summary,
            String fileType,
            String fileName,
            String currentVersion,
            boolean essential,
            boolean pinned,
            List<String> sections,
            String authorName,
            Instant updatedAt
    ) {}

    private final SpringDataKnowledgeDocRepository repository;
    private final MemberRepositoryPort memberRepository;
    private final ObjectMapper objectMapper;

    public KnowledgeService(
            SpringDataKnowledgeDocRepository repository,
            MemberRepositoryPort memberRepository,
            ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.memberRepository = memberRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocView> listAll() {
        Map<UUID, String> names = loadNames();
        return repository.findAllByOrderByPinnedDescUpdatedAtDesc().stream()
                .map(e -> toView(e, names))
                .toList();
    }

    @Transactional
    public KnowledgeDocView create(
            Member actor,
            String areaCode,
            String category,
            String title,
            String summary,
            String fileType,
            String fileName,
            String version,
            boolean essential,
            boolean pinned,
            List<String> sections
    ) {
        Instant now = Instant.now();
        String sectionsJson = writeSections(sections);
        KnowledgeDocJpaEntity saved = repository.save(new KnowledgeDocJpaEntity(
                UUID.randomUUID(),
                (areaCode == null || areaCode.isBlank() || "GENERAL".equalsIgnoreCase(areaCode)) ? null : areaCode.trim().toUpperCase(),
                category.trim().toUpperCase(),
                title.trim(),
                summary == null ? "" : summary.trim(),
                (fileType == null || fileType.isBlank()) ? "PDF" : fileType.trim(),
                (fileName == null || fileName.isBlank()) ? "Documento_FMS.pdf" : fileName.trim(),
                (version == null || version.isBlank()) ? "v1.0" : version.trim(),
                essential,
                pinned,
                sectionsJson,
                actor.getId(),
                now,
                now
        ));
        return toView(saved, loadNames());
    }

    @Transactional
    public KnowledgeDocView togglePin(UUID docId) {
        KnowledgeDocJpaEntity entity = repository.findById(docId)
                .orElseThrow(() -> DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado."));
        entity.setPinned(!entity.isPinned());
        entity.setUpdatedAt(Instant.now());
        return toView(repository.save(entity), loadNames());
    }

    @Transactional
    public KnowledgeDocView update(
            UUID docId,
            String areaCode,
            String category,
            String title,
            String summary,
            String version,
            boolean essential,
            boolean pinned,
            List<String> sections
    ) {
        KnowledgeDocJpaEntity entity = repository.findById(docId)
                .orElseThrow(() -> DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado."));
        entity.setAreaCode((areaCode == null || areaCode.isBlank() || "GENERAL".equalsIgnoreCase(areaCode)) ? null : areaCode.trim().toUpperCase());
        if (category != null && !category.isBlank()) entity.setCategory(category.trim().toUpperCase());
        if (title != null && !title.isBlank()) entity.setTitle(title.trim());
        if (summary != null) entity.setSummary(summary.trim());
        if (version != null && !version.isBlank()) entity.setCurrentVersion(version.trim());
        entity.setEssential(essential);
        entity.setPinned(pinned);
        if (sections != null && !sections.isEmpty()) entity.setSectionsJson(writeSections(sections));
        entity.setUpdatedAt(Instant.now());
        return toView(repository.save(entity), loadNames());
    }

    @Transactional
    public void delete(UUID docId) {
        if (!repository.existsById(docId)) {
            throw DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado.");
        }
        repository.deleteById(docId);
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

    private Map<UUID, String> loadNames() {
        Map<UUID, String> map = new HashMap<>();
        for (Member m : memberRepository.findAll()) map.put(m.getId(), m.getDisplayName());
        return map;
    }

    private KnowledgeDocView toView(KnowledgeDocJpaEntity e, Map<UUID, String> names) {
        return new KnowledgeDocView(
                e.getId(), e.getAreaCode(), e.getCategory(), e.getTitle(), e.getSummary(),
                e.getFileType(), e.getFileName(), e.getCurrentVersion(), e.isEssential(),
                e.isPinned(), readSections(e.getSectionsJson()),
                names.getOrDefault(e.getCreatedBy(), "Equipo FMS"), e.getUpdatedAt()
        );
    }
}
