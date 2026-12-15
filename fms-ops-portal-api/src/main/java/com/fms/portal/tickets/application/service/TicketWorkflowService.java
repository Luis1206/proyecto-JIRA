package com.fms.portal.tickets.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.domain.model.*;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class TicketWorkflowService {

    public record SubtaskView(UUID id, String title, boolean done, int position) {}
    public record CommentView(UUID id, UUID authorId, String authorName, String body, Instant createdAt) {}
    public record AuditView(UUID id, UUID actorId, String actorName, String action, String fromValue, String toValue, Instant createdAt) {}

    public record AreaTicketCardView(
            UUID assignmentId,
            UUID ticketId,
            String ticketNumber,
            String subject,
            String description,
            String origin,
            boolean closedByAbsence,
            String areaCode,
            TicketWorkflowState workflowState,
            TicketPriority priority,
            UUID assigneeId,
            String assigneeName,
            String blockedReason,
            LocalDate dueDate,
            int subtasksDone,
            int subtasksTotal,
            int commentsCount,
            Instant updatedAt
    ) {}

    public record AreaTicketDetailView(
            AreaTicketCardView card,
            List<SubtaskView> subtasks,
            List<CommentView> comments,
            List<AuditView> auditLogs
    ) {}

    private final SpringDataTicketRepository ticketRepository;
    private final SpringDataTicketAssignmentRepository assignmentRepository;
    private final SpringDataTicketSubtaskRepository subtaskRepository;
    private final SpringDataTicketCommentRepository commentRepository;
    private final SpringDataTicketAuditRepository auditRepository;
    private final AreaRepositoryPort areaRepository;
    private final MemberRepositoryPort memberRepository;
    private final ApplicationEventPublisher eventPublisher;

    public TicketWorkflowService(
            SpringDataTicketRepository ticketRepository,
            SpringDataTicketAssignmentRepository assignmentRepository,
            SpringDataTicketSubtaskRepository subtaskRepository,
            SpringDataTicketCommentRepository commentRepository,
            SpringDataTicketAuditRepository auditRepository,
            AreaRepositoryPort areaRepository,
            MemberRepositoryPort memberRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.ticketRepository = ticketRepository;
        this.assignmentRepository = assignmentRepository;
        this.subtaskRepository = subtaskRepository;
        this.commentRepository = commentRepository;
        this.auditRepository = auditRepository;
        this.areaRepository = areaRepository;
        this.memberRepository = memberRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public List<AreaTicketCardView> listAreaTickets(AreaCode areaCode) {
        Map<UUID, String> memberNames = loadMemberNames();
        return assignmentRepository.findByAreaCodeOrderByUpdatedAtDesc(areaCode.value()).stream()
                .map(a -> toCardView(a, memberNames))
                .toList();
    }

    @Transactional
    public AreaTicketCardView createManualTicket(
            Member actor,
            AreaCode areaCode,
            String subject,
            String description,
            TicketPriority priority,
            UUID assigneeId,
            LocalDate dueDate
    ) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        if (subject == null || subject.isBlank()) {
            throw DomainException.badRequest("INVALID_SUBJECT", "El asunto del tiquete es obligatorio.");
        }
        Instant now = Instant.now();
        String ticketNumber = "M-" + (System.currentTimeMillis() % 1_000_000L);
        TicketJpaEntity ticket = ticketRepository.save(new TicketJpaEntity(
                UUID.randomUUID(),
                ticketNumber,
                subject.trim(),
                description == null ? "" : description.trim(),
                "Manual",
                TicketOrigin.MANUAL.name(),
                false,
                null,
                now,
                now
        ));

        TicketAreaAssignmentJpaEntity assignment = assignmentRepository.save(new TicketAreaAssignmentJpaEntity(
                UUID.randomUUID(),
                ticket.getId(),
                areaCode.value(),
                TicketWorkflowState.TO_DO.name(),
                (priority == null ? TicketPriority.MEDIUM : priority).name(),
                assigneeId,
                null,
                dueDate,
                "[]",
                now,
                now
        ));

        recordAudit(assignment.getId(), actor.getId(), "CREATED", null, "TO_DO");
        return toCardView(assignment, loadMemberNames());
    }

    @Transactional
    public AreaTicketCardView transitionState(
            Member actor,
            UUID assignmentId,
            TicketWorkflowState targetState,
            String blockedReason
    ) {
        TicketAreaAssignmentJpaEntity assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> DomainException.notFound("ASSIGNMENT_NOT_FOUND", "Tiquete de area no encontrado."));

        TicketWorkflowState current = TicketWorkflowState.valueOf(assignment.getWorkflowState());
        current.validateTransition(targetState, blockedReason);

        if (current != targetState) {
            assignment.setWorkflowState(targetState.name());
            assignment.setBlockedReason(targetState == TicketWorkflowState.BLOCKED ? blockedReason.trim() : null);
            assignment.setUpdatedAt(Instant.now());
            assignmentRepository.save(assignment);

            String toVal = targetState == TicketWorkflowState.BLOCKED
                    ? targetState.name() + " (" + blockedReason.trim() + ")"
                    : targetState.name();
            recordAudit(assignment.getId(), actor.getId(), "STATE_CHANGED", current.name(), toVal);

            eventPublisher.publishEvent(new TicketStateChangedEvent(
                    assignment.getId(),
                    assignment.getTicketId(),
                    AreaCode.of(assignment.getAreaCode()),
                    current,
                    targetState,
                    actor.getId(),
                    Instant.now()
            ));
        }
        return toCardView(assignment, loadMemberNames());
    }

    @Transactional
    public AreaTicketCardView updateAssignment(
            Member actor,
            UUID assignmentId,
            TicketPriority priority,
            UUID assigneeId,
            boolean clearAssignee,
            LocalDate dueDate
    ) {
        TicketAreaAssignmentJpaEntity assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> DomainException.notFound("ASSIGNMENT_NOT_FOUND", "Tiquete de area no encontrado."));

        if (priority != null && !priority.name().equals(assignment.getPriority())) {
            String prev = assignment.getPriority();
            assignment.setPriority(priority.name());
            recordAudit(assignment.getId(), actor.getId(), "PRIORITY_CHANGED", prev, priority.name());
        }
        if (clearAssignee) {
            assignment.setAssigneeId(null);
            recordAudit(assignment.getId(), actor.getId(), "ASSIGNEE_CHANGED", null, "UNASSIGNED");
        } else if (assigneeId != null && !assigneeId.equals(assignment.getAssigneeId())) {
            assignment.setAssigneeId(assigneeId);
            recordAudit(assignment.getId(), actor.getId(), "ASSIGNEE_CHANGED", null, assigneeId.toString());
        }
        if (dueDate != null) {
            assignment.setDueDate(dueDate);
        }
        assignment.setUpdatedAt(Instant.now());
        assignmentRepository.save(assignment);
        return toCardView(assignment, loadMemberNames());
    }

    @Transactional(readOnly = true)
    public AreaTicketDetailView getDetail(UUID assignmentId) {
        TicketAreaAssignmentJpaEntity assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> DomainException.notFound("ASSIGNMENT_NOT_FOUND", "Tiquete de area no encontrado."));
        Map<UUID, String> names = loadMemberNames();
        List<SubtaskView> subtasks = subtaskRepository.findByAssignmentIdOrderByPositionAscCreatedAtAsc(assignmentId)
                .stream()
                .map(s -> new SubtaskView(s.getId(), s.getTitle(), s.isDone(), s.getPosition()))
                .toList();
        List<CommentView> comments = commentRepository.findByAssignmentIdOrderByCreatedAtDesc(assignmentId)
                .stream()
                .map(c -> new CommentView(c.getId(), c.getAuthorId(), names.getOrDefault(c.getAuthorId(), "Usuario"), c.getBody(), c.getCreatedAt()))
                .toList();
        List<AuditView> audits = auditRepository.findByAssignmentIdOrderByCreatedAtDesc(assignmentId)
                .stream()
                .map(a -> new AuditView(a.getId(), a.getActorId(), names.getOrDefault(a.getActorId(), "Sistema"), a.getAction(), a.getFromValue(), a.getToValue(), a.getCreatedAt()))
                .toList();
        return new AreaTicketDetailView(toCardView(assignment, names), subtasks, comments, audits);
    }

    @Transactional
    public SubtaskView addSubtask(UUID assignmentId, String title) {
        if (!assignmentRepository.existsById(assignmentId)) {
            throw DomainException.notFound("ASSIGNMENT_NOT_FOUND", "Tiquete de area no encontrado.");
        }
        int nextPos = subtaskRepository.findByAssignmentIdOrderByPositionAscCreatedAtAsc(assignmentId).size();
        TicketSubtaskJpaEntity saved = subtaskRepository.save(new TicketSubtaskJpaEntity(
                UUID.randomUUID(), assignmentId, title.trim(), false, nextPos, Instant.now()
        ));
        return new SubtaskView(saved.getId(), saved.getTitle(), saved.isDone(), saved.getPosition());
    }

    @Transactional
    public SubtaskView toggleSubtask(UUID subtaskId) {
        TicketSubtaskJpaEntity entity = subtaskRepository.findById(subtaskId)
                .orElseThrow(() -> DomainException.notFound("SUBTASK_NOT_FOUND", "Subtarea no encontrada."));
        entity.setDone(!entity.isDone());
        TicketSubtaskJpaEntity saved = subtaskRepository.save(entity);
        return new SubtaskView(saved.getId(), saved.getTitle(), saved.isDone(), saved.getPosition());
    }

    @Transactional
    public CommentView addComment(Member actor, UUID assignmentId, String body) {
        if (!assignmentRepository.existsById(assignmentId)) {
            throw DomainException.notFound("ASSIGNMENT_NOT_FOUND", "Tiquete de area no encontrado.");
        }
        TicketCommentJpaEntity saved = commentRepository.save(new TicketCommentJpaEntity(
                UUID.randomUUID(), assignmentId, actor.getId(), body.trim(), Instant.now()
        ));
        return new CommentView(saved.getId(), actor.getId(), actor.getDisplayName(), saved.getBody(), saved.getCreatedAt());
    }

    private void recordAudit(UUID assignmentId, UUID actorId, String action, String fromValue, String toValue) {
        auditRepository.save(new TicketAuditLogJpaEntity(
                UUID.randomUUID(), assignmentId, actorId, action, fromValue, toValue, Instant.now()
        ));
    }

    private Map<UUID, String> loadMemberNames() {
        Map<UUID, String> map = new HashMap<>();
        for (Member m : memberRepository.findAll()) {
            map.put(m.getId(), m.getDisplayName());
        }
        return map;
    }

    private AreaTicketCardView toCardView(TicketAreaAssignmentJpaEntity a, Map<UUID, String> memberNames) {
        TicketJpaEntity ticket = ticketRepository.findById(a.getTicketId())
                .orElseThrow(() -> DomainException.notFound("TICKET_NOT_FOUND", "Tiquete maestro no encontrado."));
        List<TicketSubtaskJpaEntity> subtasks = subtaskRepository.findByAssignmentIdOrderByPositionAscCreatedAtAsc(a.getId());
        int done = (int) subtasks.stream().filter(TicketSubtaskJpaEntity::isDone).count();
        int comments = commentRepository.findByAssignmentIdOrderByCreatedAtDesc(a.getId()).size();
        return new AreaTicketCardView(
                a.getId(),
                ticket.getId(),
                ticket.getTicketNumber(),
                ticket.getSubject(),
                ticket.getDescription(),
                ticket.getOrigin(),
                ticket.isClosedByAbsence(),
                a.getAreaCode(),
                TicketWorkflowState.valueOf(a.getWorkflowState()),
                TicketPriority.valueOf(a.getPriority()),
                a.getAssigneeId(),
                a.getAssigneeId() != null ? memberNames.getOrDefault(a.getAssigneeId(), "Usuario") : null,
                a.getBlockedReason(),
                a.getDueDate(),
                done,
                subtasks.size(),
                comments,
                a.getUpdatedAt()
        );
    }
}
