package com.fms.portal.tickets.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataTicketImportRepository extends JpaRepository<TicketImportJpaEntity, UUID> {
    List<TicketImportJpaEntity> findTop10ByOrderByImportedAtDesc();
}
