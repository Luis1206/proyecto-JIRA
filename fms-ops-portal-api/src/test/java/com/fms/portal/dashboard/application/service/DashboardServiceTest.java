package com.fms.portal.dashboard.application.service;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.domain.port.in.ReleaseQueryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.tickets.domain.port.in.TicketQueryPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private AreaRepositoryPort areaRepository;
    @Mock
    private TicketQueryPort ticketQueryPort;
    @Mock
    private ReleaseQueryPort releaseQueryPort;

    private DashboardService service;

    @BeforeEach
    void setUp() {
        service = new DashboardService(areaRepository, ticketQueryPort, releaseQueryPort);
    }

    @Test
    void radarMarksAreaRedWhenBlockedTicketExists() {
        when(areaRepository.findAllActive()).thenReturn(List.of(new Area(AreaCode.of("FTS"), "FTS", true, Instant.now())));
        when(ticketQueryPort.findAssignmentsByArea("FTS")).thenReturn(List.of(
                new TicketQueryPort.TicketAssignmentSummary(
                        UUID.randomUUID(), UUID.randomUUID(), "FTS", "TKT-101", "Error AVL",
                        "BLOCKED", "CRITICAL", UUID.randomUUID(), "Esperando insumo"
                )
        ));
        when(releaseQueryPort.countCsrsByArea("FTS")).thenReturn(1);
        when(releaseQueryPort.findWorkRequestsByAreaAndSection("FTS", "UAT")).thenReturn(List.of());
        when(releaseQueryPort.findWorkRequestsByAreaAndSection("FTS", "ETC")).thenReturn(List.of());
        when(releaseQueryPort.findDeploymentsByArea("FTS")).thenReturn(List.of());

        var radar = service.getRadar();

        assertThat(radar.totalBlockedTickets()).isEqualTo(1);
        assertThat(radar.areas()).hasSize(1);
        assertThat(radar.areas().get(0).health()).isEqualTo("RED");
        assertThat(radar.alerts()).hasSize(1);
        assertThat(radar.alerts().get(0).type()).isEqualTo("BLOCKED");
    }

    @Test
    void myWorkspaceMapsWorkflowStateToTimelineStage() {
        Member actor = Member.create("luis", "Luis", "hash", Role.MEMBER, AreaCode.of("FTS"), false);
        when(ticketQueryPort.findAssignmentsByAssignee(actor.getId())).thenReturn(List.of(
                new TicketQueryPort.TicketAssignmentSummary(
                        UUID.randomUUID(), UUID.randomUUID(), "FTS", "TKT-200", "Prueba QA",
                        "IN_QA", "HIGH", actor.getId(), null
                )
        ));

        var items = service.getMyWorkspace(actor);

        assertThat(items).hasSize(1);
        assertThat(items.get(0).currentStageIndex()).isEqualTo(3);
    }
}
