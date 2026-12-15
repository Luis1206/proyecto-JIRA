package com.fms.portal.tickets.application.service;

import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.tickets.domain.model.TicketOrigin;
import com.fms.portal.tickets.domain.port.out.TicketFileParserPort;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TicketImportServiceTest {

    @Mock private TicketFileParserPort fileParser;
    @Mock private SpringDataTicketRepository ticketRepository;
    @Mock private SpringDataTicketImportRepository importRepository;
    @Mock private SpringDataTicketAssignmentRepository assignmentRepository;
    @Mock private AreaRepositoryPort areaRepository;

    private TicketImportService service;

    @BeforeEach
    void setUp() {
        service = new TicketImportService(fileParser, ticketRepository, importRepository, assignmentRepository, areaRepository);
    }

    @Test
    void previewImport_computesAddedKeptAndClosedByAbsence() {
        Instant now = Instant.now();
        TicketJpaEntity t910001 = new TicketJpaEntity(UUID.randomUUID(), "910001", "Consulta saldo", "", "Abierto", TicketOrigin.CSV.name(), false, null, now, now);
        TicketJpaEntity t910002 = new TicketJpaEntity(UUID.randomUUID(), "910002", "Reporte", "", "Abierto", TicketOrigin.CSV.name(), false, null, now, now);

        when(fileParser.parse(eq("ticket-day-2.csv"), any(), eq("utf-8"))).thenReturn(List.of(
                new TicketFileParserPort.ParsedTicketRow("910002", "Reporte", "Abierto"),
                new TicketFileParserPort.ParsedTicketRow("910003", "Transacciones", "Abierto")
        ));
        when(ticketRepository.findAll()).thenReturn(List.of(t910001, t910002));
        when(ticketRepository.findByOriginAndClosedByAbsenceFalse(TicketOrigin.CSV.name())).thenReturn(List.of(t910001, t910002));

        TicketImportService.ImportPreviewResult preview = service.previewImport("ticket-day-2.csv", new ByteArrayInputStream(new byte[0]), "utf-8");

        assertThat(preview.toAdd()).extracting(TicketImportService.ImportDiffItem::ticketNumber).containsExactly("910003");
        assertThat(preview.toKeep()).extracting(TicketImportService.ImportDiffItem::ticketNumber).containsExactly("910002");
        assertThat(preview.toCloseByAbsence()).extracting(TicketImportService.ImportDiffItem::ticketNumber).containsExactly("910001");
    }
}
