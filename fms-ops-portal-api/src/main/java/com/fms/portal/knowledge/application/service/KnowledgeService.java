package com.fms.portal.knowledge.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.in.MemberDirectoryPort;
import com.fms.portal.knowledge.domain.model.KnowledgeDocument;
import com.fms.portal.knowledge.domain.port.out.KnowledgeDocRepositoryPort;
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

    private final KnowledgeDocRepositoryPort repository;
    private final MemberDirectoryPort memberDirectory;

    public KnowledgeService(
            KnowledgeDocRepositoryPort repository,
            MemberDirectoryPort memberDirectory
    ) {
        this.repository = repository;
        this.memberDirectory = memberDirectory;
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocView> listAll() {
        Map<UUID, String> names = memberDirectory.findAllDisplayNames();
        return repository.findAllOrdered().stream()
                .map(d -> toView(d, names))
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
        KnowledgeDocument doc = KnowledgeDocument.create(
                areaCode, category, title, summary, fileType, fileName, version, essential, pinned, sections, actor.getId()
        );
        return toView(repository.save(doc), memberDirectory.findAllDisplayNames());
    }

    @Transactional
    public KnowledgeDocView togglePin(UUID docId) {
        KnowledgeDocument doc = repository.findById(docId)
                .orElseThrow(() -> DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado."));
        doc.togglePin();
        return toView(repository.save(doc), memberDirectory.findAllDisplayNames());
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
        KnowledgeDocument doc = repository.findById(docId)
                .orElseThrow(() -> DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado."));
        doc.update(areaCode, category, title, summary, version, essential, pinned, sections);
        return toView(repository.save(doc), memberDirectory.findAllDisplayNames());
    }

    @Transactional
    public void delete(UUID docId) {
        if (!repository.existsById(docId)) {
            throw DomainException.notFound("DOC_NOT_FOUND", "Documento no encontrado.");
        }
        repository.deleteById(docId);
    }

    private KnowledgeDocView toView(KnowledgeDocument d, Map<UUID, String> names) {
        return new KnowledgeDocView(
                d.getId(), d.getAreaCode(), d.getCategory(), d.getTitle(), d.getSummary(),
                d.getFileType(), d.getFileName(), d.getCurrentVersion(), d.isEssential(),
                d.isPinned(), d.getSections(),
                names.getOrDefault(d.getCreatedBy(), "Equipo FMS"), d.getUpdatedAt()
        );
    }
}
