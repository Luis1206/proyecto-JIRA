package com.fms.portal.tickets.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.tickets.application.service.TicketWorkflowService;
import com.fms.portal.tickets.domain.model.TicketPriority;
import com.fms.portal.tickets.domain.model.TicketWorkflowState;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class TicketController {

    private final TicketWorkflowService workflowService;

    public TicketController(TicketWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    public record CreateManualTicketRequest(
            @NotBlank String subject,
            String description,
            TicketPriority priority,
            UUID assigneeId,
            LocalDate dueDate
    ) {}

    public record TransitionRequest(
            @NotNull TicketWorkflowState targetState,
            String blockedReason
    ) {}

    public record UpdateAssignmentRequest(
            TicketPriority priority,
            UUID assigneeId,
            boolean clearAssignee,
            LocalDate dueDate
    ) {}

    public record AddSubtaskRequest(@NotBlank String title) {}
    public record AddCommentRequest(@NotBlank String body) {}

    @GetMapping("/areas/{areaCode}/tickets")
    public Map<String, List<TicketWorkflowService.AreaTicketCardView>> listAreaTickets(@PathVariable String areaCode) {
        return Map.of("tickets", workflowService.listAreaTickets(AreaCode.of(areaCode)));
    }

    @PostMapping("/areas/{areaCode}/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketWorkflowService.AreaTicketCardView createManual(
            Authentication authentication,
            @PathVariable String areaCode,
            @Valid @RequestBody CreateManualTicketRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workflowService.createManualTicket(
                actor, AreaCode.of(areaCode), req.subject(), req.description(), req.priority(), req.assigneeId(), req.dueDate()
        );
    }

    @GetMapping("/ticket-assignments/{assignmentId}")
    public TicketWorkflowService.AreaTicketDetailView getDetail(@PathVariable UUID assignmentId) {
        return workflowService.getDetail(assignmentId);
    }

    @PatchMapping("/ticket-assignments/{assignmentId}/transition")
    public TicketWorkflowService.AreaTicketCardView transition(
            Authentication authentication,
            @PathVariable UUID assignmentId,
            @Valid @RequestBody TransitionRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workflowService.transitionState(actor, assignmentId, req.targetState(), req.blockedReason());
    }

    @PatchMapping("/ticket-assignments/{assignmentId}")
    public TicketWorkflowService.AreaTicketCardView update(
            Authentication authentication,
            @PathVariable UUID assignmentId,
            @RequestBody UpdateAssignmentRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workflowService.updateAssignment(
                actor, assignmentId, req.priority(), req.assigneeId(), req.clearAssignee(), req.dueDate()
        );
    }

    @PostMapping("/ticket-assignments/{assignmentId}/subtasks")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketWorkflowService.SubtaskView addSubtask(
            @PathVariable UUID assignmentId,
            @Valid @RequestBody AddSubtaskRequest req
    ) {
        return workflowService.addSubtask(assignmentId, req.title());
    }

    @PatchMapping("/ticket-subtasks/{subtaskId}/toggle")
    public TicketWorkflowService.SubtaskView toggleSubtask(@PathVariable UUID subtaskId) {
        return workflowService.toggleSubtask(subtaskId);
    }

    @PostMapping("/ticket-assignments/{assignmentId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketWorkflowService.CommentView addComment(
            Authentication authentication,
            @PathVariable UUID assignmentId,
            @Valid @RequestBody AddCommentRequest req
    ) {
        Member actor = (Member) authentication.getPrincipal();
        return workflowService.addComment(actor, assignmentId, req.body());
    }
}
