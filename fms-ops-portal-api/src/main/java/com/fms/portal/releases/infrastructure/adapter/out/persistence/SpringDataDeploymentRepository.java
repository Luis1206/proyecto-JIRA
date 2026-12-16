package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface SpringDataDeploymentRepository extends JpaRepository<DeploymentJpaEntity, UUID> {
    List<DeploymentJpaEntity> findByAreaCodeOrderByPlannedDateDesc(String areaCode);

    @Query(value = "SELECT csr_id FROM deployment_csrs WHERE deployment_id = :deploymentId", nativeQuery = true)
    List<UUID> findLinkedCsrIds(@Param("deploymentId") UUID deploymentId);

    @Modifying
    @Query(value = "DELETE FROM deployment_csrs WHERE deployment_id = :deploymentId", nativeQuery = true)
    void clearLinkedCsrs(@Param("deploymentId") UUID deploymentId);

    @Modifying
    @Query(value = "INSERT INTO deployment_csrs (deployment_id, csr_id) VALUES (:deploymentId, :csrId) ON CONFLICT DO NOTHING", nativeQuery = true)
    void linkCsr(@Param("deploymentId") UUID deploymentId, @Param("csrId") UUID csrId);
}
