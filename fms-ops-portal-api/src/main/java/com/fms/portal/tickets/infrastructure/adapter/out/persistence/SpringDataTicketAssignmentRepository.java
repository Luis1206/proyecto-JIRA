package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataTicketAssignmentRepository extends JpaRepository<TicketAreaAssignmentJpaEntity, UUID> {
    List<TicketAreaAssignmentJpaEntity> findByAreaCodeOrderByUpdatedAtDesc(String areaCode);
    List<TicketAreaAssignmentJpaEntity> findByTicketId(UUID ticketId);
    Optional<TicketAreaAssignmentJpaEntity> findByTicketIdAndAreaCode(UUID ticketId, String areaCode);
}
