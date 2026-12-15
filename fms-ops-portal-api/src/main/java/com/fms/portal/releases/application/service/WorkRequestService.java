package com.fms.portal.releases.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.domain.model.WorkRequestStatusChangedEvent;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.SpringDataWorkRequestRepository;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.WorkRequestJpaEntity;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class WorkRequestService {

    private static final Set<String> VALID_SECTIONS = Set.of("UAT", "ETC");
    private static final Set<String> VALID_STATUSES = Set.of("PENDING", "IN_PROGRESS", "APPROVED", "REJECTED");

    public record WorkRequestView(
            UUID id,
            String areaCode,
            String section,
            String code,
            String title,
            String status,
            UUID assigneeId,
            String notes,
            Instant updatedAt
    ) {}

    private final SpringDataWorkRequestRepository repository;
    private final AreaRepositoryPort areaRepository;
    private final ApplicationEventPublisher eventPublisher;

    public WorkRequestService(
            SpringDataWorkRequestRepository repository,
            AreaRepositoryPort areaRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.repository = repository;
        this.areaRepository = areaRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public List<WorkRequestView> list(AreaCode areaCode, String section) {
        String sec = normalizeSection(section);
        return repository.findByAreaCodeAndSectionOrderByUpdatedAtDesc(areaCode.value(), sec).stream()
                .map(this::toView)
                .toList();
    }

    @Transactional
    public WorkRequestView create(
            Member actor,
            AreaCode areaCode,
            String section,
            String code,
            String title,
            String notes
    ) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        String sec = normalizeSection(section);
        Instant now = Instant.now();
        String finalCode = (code == null || code.isBlank())
                ? sec + "-" + (System.currentTimeMillis() % 100_000L)
                : code.trim().toUpperCase();

        WorkRequestJpaEntity saved = repository.save(new WorkRequestJpaEntity(
                UUID.randomUUID(),
                areaCode.value(),
                sec,
                finalCode,
                title.trim(),
                "PENDING",
                actor.getId(),
                notes == null ? "" : notes.trim(),
                now,
                now
        ));
        return toView(saved);
    }

    @Transactional
    public WorkRequestView updateStatus(Member actor, UUID id, String newStatus, String notes) {
        String normalized = newStatus == null ? "" : newStatus.trim().toUpperCase();
        if (!VALID_STATUSES.contains(normalized)) {
            throw DomainException.badRequest("INVALID_STATUS", "Estado UAT/ETC invalido: " + newStatus);
        }
        WorkRequestJpaEntity entity = repository.findById(id)
                .orElseThrow(() -> DomainException.notFound("WORK_REQUEST_NOT_FOUND", "Solicitud no encontrada."));

        String prev = entity.getStatus();
        entity.setStatus(normalized);
        if (notes != null) entity.setNotes(notes.trim());
        entity.setUpdatedAt(Instant.now());
        WorkRequestJpaEntity saved = repository.save(entity);

        if (!prev.equals(normalized)) {
            eventPublisher.publishEvent(new WorkRequestStatusChangedEvent(
                    saved.getId(),
                    AreaCode.of(saved.getAreaCode()),
                    saved.getSection(),
                    prev,
                    normalized,
                    actor.getId(),
                    Instant.now()
            ));
        }
        return toView(saved);
    }

    private String normalizeSection(String section) {
        String sec = section == null ? "" : section.trim().toUpperCase();
        if (!VALID_SECTIONS.contains(sec)) {
            throw DomainException.badRequest("INVALID_SECTION", "La seccion debe ser UAT o ETC.");
        }
        return sec;
    }

    private WorkRequestView toView(WorkRequestJpaEntity e) {
        return new WorkRequestView(
                e.getId(), e.getAreaCode(), e.getSection(), e.getCode(),
                e.getTitle(), e.getStatus(), e.getAssigneeId(), e.getNotes(), e.getUpdatedAt()
        );
    }
}
