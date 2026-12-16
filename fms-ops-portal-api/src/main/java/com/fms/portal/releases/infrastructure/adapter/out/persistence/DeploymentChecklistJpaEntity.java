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
import java.util.UUID;

@Entity
@Table(name = "deployment_checklists")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class DeploymentChecklistJpaEntity {
    @Id
    private UUID id;
    @Column(name = "deployment_id", nullable = false)
    private UUID deploymentId;
    @Column(name = "phase", nullable = false, length = 8)
    private String phase;
    @Column(name = "label", nullable = false)
    private String label;
    @Column(name = "checked", nullable = false)
    private boolean checked;
    @Column(name = "checked_by")
    private UUID checkedBy;
    @Column(name = "checked_at")
    private Instant checkedAt;
}
