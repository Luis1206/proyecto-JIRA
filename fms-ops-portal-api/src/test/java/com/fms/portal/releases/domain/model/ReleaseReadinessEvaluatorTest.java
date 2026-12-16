package com.fms.portal.releases.domain.model;

import com.fms.portal.tickets.domain.model.TicketWorkflowState;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReleaseReadinessEvaluatorTest {

    @Test
    void evaluate_whenTicketIsBlocked_returnsRed() {
        var result = ReleaseReadinessEvaluator.evaluate(new ReleaseReadinessEvaluator.EvaluationInput(
                2,
                List.of(TicketWorkflowState.RESOLVED, TicketWorkflowState.BLOCKED),
                List.of("APPROVED"),
                0
        ));
        assertThat(result.status()).isEqualTo(ReleaseReadinessEvaluator.ReadinessStatus.RED);
    }

    @Test
    void evaluate_whenUatPendingOrPreChecksOpen_returnsAmber() {
        var result = ReleaseReadinessEvaluator.evaluate(new ReleaseReadinessEvaluator.EvaluationInput(
                1,
                List.of(TicketWorkflowState.RESOLVED),
                List.of("PENDING"),
                0
        ));
        assertThat(result.status()).isEqualTo(ReleaseReadinessEvaluator.ReadinessStatus.AMBER);
    }

    @Test
    void evaluate_whenAllResolvedApprovedAndChecked_returnsGreen() {
        var result = ReleaseReadinessEvaluator.evaluate(new ReleaseReadinessEvaluator.EvaluationInput(
                2,
                List.of(TicketWorkflowState.RESOLVED, TicketWorkflowState.RESOLVED),
                List.of("APPROVED", "APPROVED"),
                0
        ));
        assertThat(result.status()).isEqualTo(ReleaseReadinessEvaluator.ReadinessStatus.GREEN);
    }
}
