package com.fms.portal.tickets.domain.port.in;

import com.fms.portal.tickets.domain.model.TicketWorkflowState;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketQueryPort {

    record TicketSummary(UUID id, String ticketNumber, String subject) {}

    record TicketAssignmentSummary(
            UUID assignmentId,
            UUID ticketId,
            String areaCode,
            String ticketNumber,
            String subject,
            String workflowState,
            String priority,
            UUID assigneeId,
            String blockedReason
    ) {}

    Optional<TicketSummary> findTicketById(UUID ticketId);

    Optional<TicketWorkflowState> findWorkflowState(UUID ticketId, String areaCode);

    List<TicketAssignmentSummary> findAssignmentsByArea(String areaCode);

    List<TicketAssignmentSummary> findAssignmentsByAssignee(UUID assigneeId);
}
