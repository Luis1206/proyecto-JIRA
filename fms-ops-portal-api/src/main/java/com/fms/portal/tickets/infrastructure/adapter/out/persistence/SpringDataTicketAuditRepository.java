package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpringDataTicketAuditRepository extends JpaRepository<TicketAuditLogJpaEntity, UUID> {
    List<TicketAuditLogJpaEntity> findByAssignmentIdOrderByCreatedAtDesc(UUID assignmentId);
}
