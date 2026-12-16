package com.fms.portal.releases.domain.model;

import com.fms.portal.tickets.domain.model.TicketWorkflowState;

import java.util.List;

public final class ReleaseReadinessEvaluator {

    public enum ReadinessStatus {
        GREEN,
        AMBER,
        RED
    }

    public record EvaluationInput(
            int linkedCsrCount,
            List<TicketWorkflowState> linkedTicketStates,
            List<String> linkedUatStatuses,
            int uncheckedPreChecks
    ) {}

    public record EvaluationResult(ReadinessStatus status, String summary) {}

    private ReleaseReadinessEvaluator() {}

    public static EvaluationResult evaluate(EvaluationInput input) {
        if (input.linkedCsrCount() == 0) {
            return new EvaluationResult(
                    ReadinessStatus.AMBER,
                    "Sin CSRs vinculados. Vincula al menos un CSR para validar trazabilidad."
            );
        }

        long blockedTickets = input.linkedTicketStates().stream()
                .filter(s -> s == TicketWorkflowState.BLOCKED)
                .count();
        if (blockedTickets > 0) {
            return new EvaluationResult(
                    ReadinessStatus.RED,
                    "Bloqueado: " + blockedTickets + " tiquete(s) en estado BLOCKED detienen la salida."
            );
        }

        long inDevTickets = input.linkedTicketStates().stream()
                .filter(s -> s == TicketWorkflowState.TO_DO || s == TicketWorkflowState.IN_ANALYSIS || s == TicketWorkflowState.IN_PROGRESS)
                .count();
        if (inDevTickets > 0) {
            return new EvaluationResult(
                    ReadinessStatus.RED,
                    "Bloqueado: " + inDevTickets + " tiquete(s) aun en desarrollo/analisis."
            );
        }

        long qaTickets = input.linkedTicketStates().stream()
                .filter(s -> s == TicketWorkflowState.IN_QA)
                .count();
        long pendingUat = input.linkedUatStatuses().stream()
                .filter(s -> !"APPROVED".equalsIgnoreCase(s))
                .count();

        if (qaTickets > 0 || pendingUat > 0 || input.uncheckedPreChecks() > 0) {
            return new EvaluationResult(
                    ReadinessStatus.AMBER,
                    String.format(
                            "Pendiente: %d en QA, %d UAT sin aprobar, %d pre-check(s) pendientes.",
                            qaTickets, pendingUat, input.uncheckedPreChecks()
                    )
            );
        }

        return new EvaluationResult(
                ReadinessStatus.GREEN,
                "Listo para desplegar: " + input.linkedCsrCount() + " CSR(s), tiquetes resueltos, UAT y pre-checks aprobados."
        );
    }
}
