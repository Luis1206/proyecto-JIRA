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
@Table(name = "ticket_imports")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class TicketImportJpaEntity {
    @Id
    private UUID id;
    @Column(name = "file_name", nullable = false)
    private String fileName;
    @Column(name = "encoding", nullable = false, length = 32)
    private String encoding;
    @Column(name = "imported_by", nullable = false)
    private UUID importedBy;
    @Column(name = "added_count", nullable = false)
    private int addedCount;
    @Column(name = "updated_count", nullable = false)
    private int updatedCount;
    @Column(name = "closed_by_absence_count", nullable = false)
    private int closedByAbsenceCount;
    @Column(name = "imported_at", nullable = false)
    private Instant importedAt;
}
