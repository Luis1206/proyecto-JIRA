package com.fms.portal.dashboard.application.service;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.domain.port.in.ReleaseQueryPort;
import com.fms.portal.tickets.domain.port.in.TicketQueryPort;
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
    private final TicketQueryPort ticketQueryPort;
    private final ReleaseQueryPort releaseQueryPort;

    public DashboardService(
            AreaRepositoryPort areaRepository,
            TicketQueryPort ticketQueryPort,
            ReleaseQueryPort releaseQueryPort
    ) {
        this.areaRepository = areaRepository;
        this.ticketQueryPort = ticketQueryPort;
        this.releaseQueryPort = releaseQueryPort;
    }

    @Transactional(readOnly = true)
    public RadarView getRadar() {
        List<Area> areas = areaRepository.findAllActive();
        List<AreaRadarCard> cards = new ArrayList<>();
        List<RadarAlert> alerts = new ArrayList<>();

        int totalActive = 0, totalBlocked = 0, totalHigh = 0, totalPendingUat = 0, totalScheduledDep = 0;

        for (Area area : areas) {
            String code = area.code().value();
            List<TicketQueryPort.TicketAssignmentSummary> areaTickets = ticketQueryPort.findAssignmentsByArea(code);
            int csrCount = releaseQueryPort.countCsrsByArea(code);
            List<ReleaseQueryPort.WorkRequestSummary> uats = releaseQueryPort.findWorkRequestsByAreaAndSection(code, "UAT");
            List<ReleaseQueryPort.WorkRequestSummary> etcs = releaseQueryPort.findWorkRequestsByAreaAndSection(code, "ETC");
            List<ReleaseQueryPort.DeploymentSummary> deps = releaseQueryPort.findDeploymentsByArea(code);

            int inProg = (int) areaTickets.stream().filter(t -> "IN_PROGRESS".equals(t.workflowState())).count();
            int blocked = (int) areaTickets.stream().filter(t -> "BLOCKED".equals(t.workflowState())).count();
            int active = (int) areaTickets.stream().filter(t -> !"RESOLVED".equals(t.workflowState())).count();
            int high = (int) areaTickets.stream()
                    .filter(t -> !"RESOLVED".equals(t.workflowState()) && ("CRITICAL".equals(t.priority()) || "HIGH".equals(t.priority())))
                    .count();
            int pendingUat = (int) uats.stream().filter(u -> !"APPROVED".equals(u.status())).count();
            int readyRel = (int) deps.stream().filter(d -> "GREEN".equals(d.readinessStatus()) && !"COMPLETED".equals(d.status())).count();
            int schedDep = (int) deps.stream().filter(d -> !"COMPLETED".equals(d.status())).count();

            totalActive += active;
            totalBlocked += blocked;
            totalHigh += high;
            totalPendingUat += pendingUat;
            totalScheduledDep += schedDep;

            for (TicketQueryPort.TicketAssignmentSummary bt : areaTickets) {
                if ("BLOCKED".equals(bt.workflowState())) {
                    alerts.add(new RadarAlert(
                            code,
                            "BLOCKED",
                            bt.ticketNumber() + " bloqueado en " + code,
                            bt.blockedReason() != null ? bt.blockedReason() : "Requiere destrabe"
                    ));
                }
            }
            for (ReleaseQueryPort.DeploymentSummary d : deps) {
                if ("GREEN".equals(d.readinessStatus()) && !"COMPLETED".equals(d.status())) {
                    alerts.add(new RadarAlert(code, "RELEASE", d.version() + " listo para desplegar", "Semáforo verde · " + d.environment()));
                }
            }

            String health = blocked > 0 ? "RED" : (pendingUat > 0 || active > 0 ? "AMBER" : "GREEN");
            cards.add(new AreaRadarCard(code, health, areaTickets.size(), etcs.size(), uats.size(), csrCount, deps.size(), inProg, blocked, readyRel));
        }

        return new RadarView(totalActive, totalBlocked, totalHigh, totalPendingUat, totalScheduledDep, alerts, cards);
    }

    @Transactional(readOnly = true)
    public List<MyWorkspaceItem> getMyWorkspace(Member actor) {
        return ticketQueryPort.findAssignmentsByAssignee(actor.getId()).stream()
                .map(a -> {
                    int stage = switch (a.workflowState()) {
                        case "TO_DO" -> 0;
                        case "IN_ANALYSIS", "IN_PROGRESS", "BLOCKED" -> 1;
                        case "IN_QA" -> 3;
                        case "RESOLVED" -> 4;
                        default -> 1;
                    };
                    return new MyWorkspaceItem(
                            a.assignmentId(),
                            a.areaCode(),
                            a.ticketNumber(),
                            a.subject(),
                            a.workflowState(),
                            a.priority(),
                            a.blockedReason(),
                            stage
                    );
                })
                .toList();
    }
}
