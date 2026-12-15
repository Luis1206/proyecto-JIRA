package com.fms.portal.tickets.domain.model;

import com.fms.portal.shared.domain.DomainException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TicketWorkflowStateTest {

    @Test
    void transition_toBlockedWithoutReason_throws400() {
        assertThatThrownBy(() -> TicketWorkflowState.IN_PROGRESS.validateTransition(TicketWorkflowState.BLOCKED, "  "))
                .isInstanceOf(DomainException.class)
                .satisfies(ex -> {
                    DomainException de = (DomainException) ex;
                    assertThat(de.getHttpStatus()).isEqualTo(400);
                    assertThat(de.getCode()).isEqualTo("BLOCKED_REASON_REQUIRED");
                });
    }

    @Test
    void transition_toBlockedWithReason_succeeds() {
        assertThatCode(() -> TicketWorkflowState.IN_PROGRESS.validateTransition(TicketWorkflowState.BLOCKED, "Esperando proveedor AVL"))
                .doesNotThrowAnyException();
    }

    @Test
    void transition_fromToDoDirectlyToResolved_isRejected() {
        assertThatThrownBy(() -> TicketWorkflowState.TO_DO.validateTransition(TicketWorkflowState.RESOLVED, null))
                .isInstanceOf(DomainException.class)
                .satisfies(ex -> assertThat(((DomainException) ex).getCode()).isEqualTo("INVALID_STATE_TRANSITION"));
    }

    @Test
    void transition_fromResolvedToInProgress_reopensTicket() {
        assertThatCode(() -> TicketWorkflowState.RESOLVED.validateTransition(TicketWorkflowState.IN_PROGRESS, null))
                .doesNotThrowAnyException();
    }
}
