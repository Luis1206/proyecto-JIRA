package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpringDataGitLabCredentialRepository extends JpaRepository<GitLabCredentialJpaEntity, UUID> {
    List<GitLabCredentialJpaEntity> findByAreaCode(String areaCode);
    Optional<GitLabCredentialJpaEntity> findByAreaCodeAndProjectCode(String areaCode, String projectCode);
}
