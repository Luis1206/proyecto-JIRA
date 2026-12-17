package com.fms.portal.dashboard.application.service;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.*;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class DashboardService {

    public record AreaRadarCard(
            String areaCode,
            String health,
            int ticketsTotal,
            int etcTotal,
            int uatTotal,
            int csrTotal,
            int deploymentsTotal,
            int inProgressCount,
            int blockedCount,
            int readyReleaseCount
    ) {}

    public record RadarAlert(String areaCode, String type, String title, String detail) {}

    public record RadarView(
            int totalActiveTickets,
            int totalBlockedTickets,
            int totalHighPriorityTickets,
            int totalPendingUat,
            int totalScheduledDeployments,
            List<RadarAlert> alerts,
            List<AreaRadarCard> areas
    ) {}

    public record MyWorkspaceItem(
            UUID assignmentId,
            String areaCode,
            String ticketNumber,
            String subject,
            String workflowState,
            String priority,
            String blockedReason,
            int currentStageIndex // 0..4 (1. Tiquete -> 2. Gestion Area -> 3. CSR -> 4. UAT/ETC -> 5. Despliegue)
    ) {}

    private final AreaRepositoryPort areaRepository;
    private final SpringDataTicketAssignmentRepository ticketAssignmentRepository;
    private final SpringDataTicketRepository ticketRepository;
    private final SpringDataCsrRepository csrRepository;
    private final SpringDataWorkRequestRepository workRequestRepository;
    private final SpringDataDeploymentRepository deploymentRepository;

    public DashboardService(
            AreaRepositoryPort areaRepository,
            SpringDataTicketAssignmentRepository ticketAssignmentRepository,
            SpringDataTicketRepository ticketRepository,
            SpringDataCsrRepository csrRepository,
            SpringDataWorkRequestRepository workRequestRepository,
            SpringDataDeploymentRepository deploymentRepository
    ) {
        this.areaRepository = areaRepository;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.ticketRepository = ticketRepository;
        this.csrRepository = csrRepository;
        this.workRequestRepository = workRequestRepository;
        this.deploymentRepository = deploymentRepository;
    }

    @Transactional(readOnly = true)
    public RadarView getRadar() {
        List<Area> areas = areaRepository.findAllActive();
        List<AreaRadarCard> cards = new ArrayList<>();
        List<RadarAlert> alerts = new ArrayList<>();

        int totalActive = 0, totalBlocked = 0, totalHigh = 0, totalPendingUat = 0, totalScheduledDep = 0;

        for (Area area : areas) {
            String code = area.code().value();
            List<TicketAreaAssignmentJpaEntity> areaTickets = ticketAssignmentRepository.findByAreaCodeOrderByUpdatedAtDesc(code);
            List<CsrJpaEntity> csrs = csrRepository.findByAreaCodeOrderByUpdatedAtDesc(code);
            List<WorkRequestJpaEntity> uats = workRequestRepository.findByAreaCodeAndSectionOrderByUpdatedAtDesc(code, "UAT");
            List<WorkRequestJpaEntity> etcs = workRequestRepository.findByAreaCodeAndSectionOrderByUpdatedAtDesc(code, "ETC");
            List<DeploymentJpaEntity> deps = deploymentRepository.findByAreaCodeOrderByPlannedDateDesc(code);

            int inProg = (int) areaTickets.stream().filter(t -> "IN_PROGRESS".equals(t.getWorkflowState())).count();
            int blocked = (int) areaTickets.stream().filter(t -> "BLOCKED".equals(t.getWorkflowState())).count();
            int active = (int) areaTickets.stream().filter(t -> !"RESOLVED".equals(t.getWorkflowState())).count();
            int high = (int) areaTickets.stream().filter(t -> !"RESOLVED".equals(t.getWorkflowState()) && ("CRITICAL".equals(t.getPriority()) || "HIGH".equals(t.getPriority()))).count();
            int pendingUat = (int) uats.stream().filter(u -> !"APPROVED".equals(u.getStatus())).count();
            int readyRel = (int) deps.stream().filter(d -> "GREEN".equals(d.getReadinessStatus()) && !"COMPLETED".equals(d.getStatus())).count();
            int schedDep = (int) deps.stream().filter(d -> !"COMPLETED".equals(d.getStatus())).count();

            totalActive += active;
            totalBlocked += blocked;
            totalHigh += high;
            totalPendingUat += pendingUat;
            totalScheduledDep += schedDep;

            for (TicketAreaAssignmentJpaEntity bt : areaTickets) {
                if ("BLOCKED".equals(bt.getWorkflowState())) {
                    String num = ticketRepository.findById(bt.getTicketId()).map(TicketJpaEntity::getTicketNumber).orElse("TKT");
                    alerts.add(new RadarAlert(code, "BLOCKED", num + " bloqueado en " + code, bt.getBlockedReason() != null ? bt.getBlockedReason() : "Requiere destrabe"));
                }
            }
            for (DeploymentJpaEntity d : deps) {
                if ("GREEN".equals(d.getReadinessStatus()) && !"COMPLETED".equals(d.getStatus())) {
                    alerts.add(new RadarAlert(code, "RELEASE", d.getVersion() + " listo para desplegar", "Semáforo verde · " + d.getEnvironment()));
                }
            }

            String health = blocked > 0 ? "RED" : (pendingUat > 0 || active > 0 ? "AMBER" : "GREEN");
            cards.add(new AreaRadarCard(code, health, areaTickets.size(), etcs.size(), uats.size(), csrs.size(), deps.size(), inProg, blocked, readyRel));
        }

        return new RadarView(totalActive, totalBlocked, totalHigh, totalPendingUat, totalScheduledDep, alerts, cards);
    }

    @Transactional(readOnly = true)
    public List<MyWorkspaceItem> getMyWorkspace(Member actor) {
        return ticketAssignmentRepository.findAll().stream()
                .filter(a -> actor.getId().equals(a.getAssigneeId()))
                .map(a -> {
                    TicketJpaEntity t = ticketRepository.findById(a.getTicketId()).orElse(null);
                    int stage = switch (a.getWorkflowState()) {
                        case "TO_DO" -> 0;
                        case "IN_ANALYSIS", "IN_PROGRESS", "BLOCKED" -> 1;
                        case "IN_QA" -> 3;
                        case "RESOLVED" -> 4;
                        default -> 1;
                    };
                    return new MyWorkspaceItem(
                            a.getId(),
                            a.getAreaCode(),
                            t != null ? t.getTicketNumber() : "TKT",
                            t != null ? t.getSubject() : "(Sin asunto)",
                            a.getWorkflowState(),
                            a.getPriority(),
                            a.getBlockedReason(),
                            stage
                    );
                })
                .toList();
    }
}
