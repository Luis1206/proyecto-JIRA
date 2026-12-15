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
@Table(name = "work_requests")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class WorkRequestJpaEntity {
    @Id
    private UUID id;
    @Column(name = "area_code", nullable = false, length = 16)
    private String areaCode;
    @Column(name = "section", nullable = false, length = 8)
    private String section;
    @Column(name = "code", nullable = false, unique = true, length = 64)
    private String code;
    @Column(name = "title", nullable = false, length = 300)
    private String title;
    @Column(name = "status", nullable = false, length = 24)
    private String status;
    @Column(name = "assignee_id")
    private UUID assigneeId;
    @Column(name = "notes", nullable = false)
    private String notes;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
