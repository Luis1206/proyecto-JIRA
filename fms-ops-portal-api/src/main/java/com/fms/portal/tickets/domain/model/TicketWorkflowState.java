package com.fms.portal.tickets.domain.model;

import com.fms.portal.shared.domain.DomainException;

import java.util.Set;

public enum TicketWorkflowState {
    TO_DO,
    IN_ANALYSIS,
    IN_PROGRESS,
    IN_QA,
    BLOCKED,
    RESOLVED;

    public Set<TicketWorkflowState> allowedNextStates() {
        return switch (this) {
            case TO_DO -> Set.of(IN_ANALYSIS, IN_PROGRESS, BLOCKED);
            case IN_ANALYSIS -> Set.of(TO_DO, IN_PROGRESS, BLOCKED);
            case IN_PROGRESS -> Set.of(IN_ANALYSIS, IN_QA, BLOCKED, RESOLVED);
            case IN_QA -> Set.of(IN_PROGRESS, BLOCKED, RESOLVED);
            case BLOCKED -> Set.of(TO_DO, IN_ANALYSIS, IN_PROGRESS, IN_QA);
            case RESOLVED -> Set.of(IN_PROGRESS);
        };
    }

    public void validateTransition(TicketWorkflowState target, String blockedReason) {
        if (target == null) {
            throw DomainException.badRequest("INVALID_STATE", "El estado destino es obligatorio.");
        }
        if (this == target) {
            return;
        }
        if (!allowedNextStates().contains(target)) {
            throw DomainException.badRequest(
                    "INVALID_STATE_TRANSITION",
                    "No se permite pasar de " + this.name() + " a " + target.name() + "."
            );
        }
        if (target == BLOCKED && (blockedReason == null || blockedReason.isBlank())) {
            throw DomainException.badRequest(
                    "BLOCKED_REASON_REQUIRED",
                    "Debes indicar un motivo de bloqueo al pasar el tiquete a BLOCKED."
            );
        }
    }
}
