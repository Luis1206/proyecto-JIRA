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
import java.util.UUID;

@Entity
@Table(name = "ticket_subtasks")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class TicketSubtaskJpaEntity {
    @Id
    private UUID id;
    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;
    @Column(name = "title", nullable = false)
    private String title;
    @Column(name = "done", nullable = false)
    private boolean done;
    @Column(name = "position", nullable = false)
    private int position;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
