package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "ticket_area_assignments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class TicketAreaAssignmentJpaEntity {
    @Id
    private UUID id;
    @Column(name = "ticket_id", nullable = false)
    private UUID ticketId;
    @Column(name = "area_code", nullable = false, length = 16)
    private String areaCode;
    @Column(name = "workflow_state", nullable = false, length = 24)
    private String workflowState;
    @Column(name = "priority", nullable = false, length = 16)
    private String priority;
    @Column(name = "assignee_id")
    private UUID assigneeId;
    @Column(name = "blocked_reason")
    private String blockedReason;
    @Column(name = "due_date")
    private LocalDate dueDate;
    @Column(name = "tags_json", nullable = false)
    private String tagsJson;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
