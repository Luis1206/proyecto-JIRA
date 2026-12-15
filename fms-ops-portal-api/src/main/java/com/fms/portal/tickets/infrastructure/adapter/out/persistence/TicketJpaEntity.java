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
@Table(name = "tickets")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class TicketJpaEntity {
    @Id
    private UUID id;
    @Column(name = "ticket_number", nullable = false, unique = true, length = 64)
    private String ticketNumber;
    @Column(name = "subject", nullable = false, length = 300)
    private String subject;
    @Column(name = "description", nullable = false)
    private String description;
    @Column(name = "external_status", nullable = false, length = 80)
    private String externalStatus;
    @Column(name = "origin", nullable = false, length = 32)
    private String origin;
    @Column(name = "closed_by_absence", nullable = false)
    private boolean closedByAbsence;
    @Column(name = "last_seen_import_id")
    private UUID lastSeenImportId;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
