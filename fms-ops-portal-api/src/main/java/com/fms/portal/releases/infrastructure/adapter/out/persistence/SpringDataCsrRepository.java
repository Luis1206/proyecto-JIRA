package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataCsrRepository extends JpaRepository<CsrJpaEntity, UUID> {
    List<CsrJpaEntity> findByAreaCodeOrderByUpdatedAtDesc(String areaCode);
    Optional<CsrJpaEntity> findByCsrNumber(String csrNumber);

    @Query(value = "SELECT ticket_id FROM csr_tickets WHERE csr_id = :csrId", nativeQuery = true)
    List<UUID> findLinkedTicketIds(@Param("csrId") UUID csrId);

    @Modifying
    @Query(value = "DELETE FROM csr_tickets WHERE csr_id = :csrId", nativeQuery = true)
    void clearLinkedTickets(@Param("csrId") UUID csrId);

    @Modifying
    @Query(value = "INSERT INTO csr_tickets (csr_id, ticket_id) VALUES (:csrId, :ticketId) ON CONFLICT DO NOTHING", nativeQuery = true)
    void linkTicket(@Param("csrId") UUID csrId, @Param("ticketId") UUID ticketId);

    @Query(value = "SELECT work_request_id FROM csr_requests WHERE csr_id = :csrId", nativeQuery = true)
    List<UUID> findLinkedWorkRequestIds(@Param("csrId") UUID csrId);

    @Modifying
    @Query(value = "INSERT INTO csr_requests (csr_id, work_request_id) VALUES (:csrId, :workRequestId) ON CONFLICT DO NOTHING", nativeQuery = true)
    void linkWorkRequest(@Param("csrId") UUID csrId, @Param("workRequestId") UUID workRequestId);
}
