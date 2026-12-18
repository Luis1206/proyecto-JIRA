package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import com.fms.portal.tickets.domain.model.TicketWorkflowState;
import com.fms.portal.tickets.domain.port.in.TicketQueryPort;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
public class TicketQueryAdapter implements TicketQueryPort {

    private final SpringDataTicketRepository ticketRepository;
    private final SpringDataTicketAssignmentRepository assignmentRepository;

    public TicketQueryAdapter(
            SpringDataTicketRepository ticketRepository,
            SpringDataTicketAssignmentRepository assignmentRepository
    ) {
        this.ticketRepository = ticketRepository;
        this.assignmentRepository = assignmentRepository;
    }

    @Override
    public Optional<TicketSummary> findTicketById(UUID ticketId) {
        return ticketRepository.findById(ticketId)
                .map(t -> new TicketSummary(t.getId(), t.getTicketNumber(), t.getSubject()));
    }

    @Override
    public Optional<TicketWorkflowState> findWorkflowState(UUID ticketId, String areaCode) {
        return assignmentRepository.findByTicketIdAndAreaCode(ticketId, areaCode)
                .map(a -> TicketWorkflowState.valueOf(a.getWorkflowState()));
    }

    @Override
    public List<TicketAssignmentSummary> findAssignmentsByArea(String areaCode) {
        return assignmentRepository.findByAreaCodeOrderByUpdatedAtDesc(areaCode).stream()
                .map(this::toSummary)
                .toList();
    }

    @Override
    public List<TicketAssignmentSummary> findAssignmentsByAssignee(UUID assigneeId) {
        return assignmentRepository.findAll().stream()
                .filter(a -> assigneeId.equals(a.getAssigneeId()))
                .map(this::toSummary)
                .toList();
    }

    private TicketAssignmentSummary toSummary(TicketAreaAssignmentJpaEntity a) {
        TicketJpaEntity t = ticketRepository.findById(a.getTicketId()).orElse(null);
        return new TicketAssignmentSummary(
                a.getId(),
                a.getTicketId(),
                a.getAreaCode(),
                t != null ? t.getTicketNumber() : "TKT",
                t != null ? t.getSubject() : "(Sin asunto)",
                a.getWorkflowState(),
                a.getPriority(),
                a.getAssigneeId(),
                a.getBlockedReason()
        );
    }
}
