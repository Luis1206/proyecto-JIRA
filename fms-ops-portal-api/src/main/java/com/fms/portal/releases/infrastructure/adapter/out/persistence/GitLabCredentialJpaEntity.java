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
@Table(name = "gitlab_credentials")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class GitLabCredentialJpaEntity {
    @Id
    private UUID id;
    @Column(name = "area_code", nullable = false, length = 16)
    private String areaCode;
    @Column(name = "project_code", nullable = false, length = 16)
    private String projectCode;
    @Column(name = "base_url", nullable = false)
    private String baseUrl;
    @Column(name = "project_path", nullable = false)
    private String projectPath;
    @Column(name = "encrypted_token", nullable = false)
    private String encryptedToken;
    @Column(name = "iv", nullable = false, length = 64)
    private String iv;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
