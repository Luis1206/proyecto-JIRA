package com.fms.portal.tickets.domain.model;

import com.fms.portal.shared.domain.AreaCode;

import java.time.Instant;
import java.util.UUID;

public record TicketStateChangedEvent(
        UUID assignmentId,
        UUID ticketId,
        AreaCode areaCode,
        TicketWorkflowState fromState,
        TicketWorkflowState toState,
        UUID actorId,
        Instant occurredAt
) {}
