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
@Table(name = "csrs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class CsrJpaEntity {
    @Id
    private UUID id;
    @Column(name = "area_code", nullable = false, length = 16)
    private String areaCode;
    @Column(name = "csr_number", nullable = false, unique = true, length = 64)
    private String csrNumber;
    @Column(name = "title", nullable = false, length = 300)
    private String title;
    @Column(name = "description", nullable = false)
    private String description;
    @Column(name = "status", nullable = false, length = 32)
    private String status;
    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
