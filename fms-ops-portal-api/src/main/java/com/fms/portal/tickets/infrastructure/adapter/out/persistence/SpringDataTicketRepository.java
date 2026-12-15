package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataTicketRepository extends JpaRepository<TicketJpaEntity, UUID> {
    Optional<TicketJpaEntity> findByTicketNumber(String ticketNumber);
    List<TicketJpaEntity> findAllByOrderByUpdatedAtDesc();
    List<TicketJpaEntity> findByOriginAndClosedByAbsenceFalse(String origin);
}
