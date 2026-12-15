package com.fms.portal.tickets.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.domain.model.TicketOrigin;
import com.fms.portal.tickets.domain.model.TicketPriority;
import com.fms.portal.tickets.domain.model.TicketWorkflowState;
import com.fms.portal.tickets.domain.port.out.TicketFileParserPort;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.Instant;
import java.util.*;

@Service
public class TicketImportService {

    public record ImportDiffItem(String ticketNumber, String subject, String externalStatus) {}

    public record ImportPreviewResult(
            String fileName,
            String encoding,
            List<ImportDiffItem> toAdd,
            List<ImportDiffItem> toKeep,
            List<ImportDiffItem> toCloseByAbsence
    ) {}

    public record ImportConfirmResult(
            UUID importId,
            int addedCount,
            int updatedCount,
            int closedByAbsenceCount
    ) {}

    public record InboxTicketView(
            UUID id,
            String ticketNumber,
            String subject,
            String externalStatus,
            String origin,
            boolean closedByAbsence,
            List<String> assignedAreas,
            Instant updatedAt
    ) {}

    private final TicketFileParserPort fileParser;
    private final SpringDataTicketRepository ticketRepository;
    private final SpringDataTicketImportRepository importRepository;
    private final SpringDataTicketAssignmentRepository assignmentRepository;
    private final AreaRepositoryPort areaRepository;

    public TicketImportService(
            TicketFileParserPort fileParser,
            SpringDataTicketRepository ticketRepository,
            SpringDataTicketImportRepository importRepository,
            SpringDataTicketAssignmentRepository assignmentRepository,
            AreaRepositoryPort areaRepository
    ) {
        this.fileParser = fileParser;
        this.ticketRepository = ticketRepository;
        this.importRepository = importRepository;
        this.assignmentRepository = assignmentRepository;
        this.areaRepository = areaRepository;
    }

    @Transactional(readOnly = true)
    public ImportPreviewResult previewImport(String fileName, InputStream content, String encoding) {
        List<TicketFileParserPort.ParsedTicketRow> incoming = fileParser.parse(fileName, content, encoding);
        Map<String, TicketJpaEntity> existingByNumber = new LinkedHashMap<>();
        for (TicketJpaEntity t : ticketRepository.findAll()) {
            existingByNumber.put(t.getTicketNumber(), t);
        }

        List<ImportDiffItem> toAdd = new ArrayList<>();
        List<ImportDiffItem> toKeep = new ArrayList<>();
        Set<String> incomingNumbers = new HashSet<>();

        for (TicketFileParserPort.ParsedTicketRow row : incoming) {
            incomingNumbers.add(row.ticketNumber());
            if (existingByNumber.containsKey(row.ticketNumber())) {
                toKeep.add(new ImportDiffItem(row.ticketNumber(), row.subject(), row.externalStatus()));
            } else {
                toAdd.add(new ImportDiffItem(row.ticketNumber(), row.subject(), row.externalStatus()));
            }
        }

        List<ImportDiffItem> toCloseByAbsence = ticketRepository
                .findByOriginAndClosedByAbsenceFalse(TicketOrigin.CSV.name())
                .stream()
                .filter(t -> !incomingNumbers.contains(t.getTicketNumber()))
                .map(t -> new ImportDiffItem(t.getTicketNumber(), t.getSubject(), t.getExternalStatus()))
                .toList();

        return new ImportPreviewResult(fileName, encoding, toAdd, toKeep, toCloseByAbsence);
    }

    @Transactional
    public ImportConfirmResult confirmImport(Member actor, String fileName, InputStream content, String encoding) {
        List<TicketFileParserPort.ParsedTicketRow> incoming = fileParser.parse(fileName, content, encoding);
        Instant now = Instant.now();
        UUID importId = UUID.randomUUID();

        TicketImportJpaEntity importRecord = new TicketImportJpaEntity(
                importId, fileName, encoding, actor.getId(), 0, 0, 0, now
        );
        importRepository.save(importRecord);

        int added = 0;
        int updated = 0;
        Set<String> incomingNumbers = new HashSet<>();

        for (TicketFileParserPort.ParsedTicketRow row : incoming) {
            incomingNumbers.add(row.ticketNumber());
            Optional<TicketJpaEntity> existing = ticketRepository.findByTicketNumber(row.ticketNumber());
            if (existing.isPresent()) {
                TicketJpaEntity entity = existing.get();
                entity.setSubject(row.subject());
                entity.setExternalStatus(row.externalStatus());
                entity.setClosedByAbsence(false);
                entity.setLastSeenImportId(importId);
                entity.setUpdatedAt(now);
                ticketRepository.save(entity);
                updated++;
            } else {
                TicketJpaEntity entity = new TicketJpaEntity(
                        UUID.randomUUID(),
                        row.ticketNumber(),
                        row.subject(),
                        "",
                        row.externalStatus(),
                        TicketOrigin.CSV.name(),
                        false,
                        importId,
                        now,
                        now
                );
                ticketRepository.save(entity);
                added++;
            }
        }

        int closed = 0;
        for (TicketJpaEntity activeCsv : ticketRepository.findByOriginAndClosedByAbsenceFalse(TicketOrigin.CSV.name())) {
            if (!incomingNumbers.contains(activeCsv.getTicketNumber())) {
                activeCsv.setClosedByAbsence(true);
                activeCsv.setUpdatedAt(now);
                ticketRepository.save(activeCsv);
                closed++;
            }
        }

        importRecord.setAddedCount(added);
        importRecord.setUpdatedCount(updated);
        importRecord.setClosedByAbsenceCount(closed);
        importRepository.save(importRecord);

        return new ImportConfirmResult(importId, added, updated, closed);
    }

    @Transactional(readOnly = true)
    public List<InboxTicketView> listInbox() {
        return ticketRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(t -> {
                    List<String> areas = assignmentRepository.findByTicketId(t.getId()).stream()
                            .map(TicketAreaAssignmentJpaEntity::getAreaCode)
                            .sorted()
                            .toList();
                    return new InboxTicketView(
                            t.getId(),
                            t.getTicketNumber(),
                            t.getSubject(),
                            t.getExternalStatus(),
                            t.getOrigin(),
                            t.isClosedByAbsence(),
                            areas,
                            t.getUpdatedAt()
                    );
                })
                .toList();
    }

    @Transactional
    public List<String> routeTicketToArea(Member actor, UUID ticketId, AreaCode areaCode) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        TicketJpaEntity ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> DomainException.notFound("TICKET_NOT_FOUND", "Tiquete no encontrado."));

        Optional<TicketAreaAssignmentJpaEntity> existing =
                assignmentRepository.findByTicketIdAndAreaCode(ticket.getId(), areaCode.value());
        if (existing.isEmpty()) {
            Instant now = Instant.now();
            assignmentRepository.save(new TicketAreaAssignmentJpaEntity(
                    UUID.randomUUID(),
                    ticket.getId(),
                    areaCode.value(),
                    TicketWorkflowState.TO_DO.name(),
                    TicketPriority.MEDIUM.name(),
                    null,
                    null,
                    null,
                    "[]",
                    now,
                    now
            ));
        }
        return assignmentRepository.findByTicketId(ticket.getId()).stream()
                .map(TicketAreaAssignmentJpaEntity::getAreaCode)
                .sorted()
                .toList();
    }
}
