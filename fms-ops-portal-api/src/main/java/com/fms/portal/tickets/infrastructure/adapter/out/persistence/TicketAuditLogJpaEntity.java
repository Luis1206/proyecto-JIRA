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
@Table(name = "ticket_audit_logs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class TicketAuditLogJpaEntity {
    @Id
    private UUID id;
    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;
    @Column(name = "actor_id", nullable = false)
    private UUID actorId;
    @Column(name = "action", nullable = false, length = 48)
    private String action;
    @Column(name = "from_value")
    private String fromValue;
    @Column(name = "to_value")
    private String toValue;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
