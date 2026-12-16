package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "deployments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class DeploymentJpaEntity {
    @Id
    private UUID id;
    @Column(name = "area_code", nullable = false, length = 16)
    private String areaCode;
    @Column(name = "version", nullable = false, length = 64)
    private String version;
    @Column(name = "environment", nullable = false, length = 24)
    private String environment;
    @Column(name = "description", nullable = false)
    private String description;
    @Column(name = "owner_id")
    private UUID ownerId;
    @Column(name = "planned_date", nullable = false)
    private LocalDate plannedDate;
    @Column(name = "status", nullable = false, length = 24)
    private String status;
    @Column(name = "readiness_status", nullable = false, length = 16)
    private String readinessStatus;
    @Column(name = "readiness_summary", nullable = false)
    private String readinessSummary;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
