package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpringDataTicketSubtaskRepository extends JpaRepository<TicketSubtaskJpaEntity, UUID> {
    List<TicketSubtaskJpaEntity> findByAssignmentIdOrderByPositionAscCreatedAtAsc(UUID assignmentId);
}
