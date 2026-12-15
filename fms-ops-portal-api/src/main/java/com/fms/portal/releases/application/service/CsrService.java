package com.fms.portal.releases.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.domain.port.out.GitLabClientPort;
import com.fms.portal.releases.infrastructure.adapter.out.crypto.AesGcmTokenEncryptor;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.*;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class CsrService {

    public record CsrView(
            UUID id,
            String areaCode,
            String csrNumber,
            String title,
            String description,
            String status,
            List<UUID> linkedTicketIds,
            List<UUID> linkedWorkRequestIds,
            Instant updatedAt
    ) {}

    public record GitLabCredentialStatusView(
            String projectCode,
            String baseUrl,
            String projectPath,
            boolean configured
    ) {}

    private final SpringDataCsrRepository csrRepository;
    private final SpringDataGitLabCredentialRepository credentialRepository;
    private final AreaRepositoryPort areaRepository;
    private final AesGcmTokenEncryptor encryptor;
    private final GitLabClientPort gitLabClient;

    public CsrService(
            SpringDataCsrRepository csrRepository,
            SpringDataGitLabCredentialRepository credentialRepository,
            AreaRepositoryPort areaRepository,
            AesGcmTokenEncryptor encryptor,
            GitLabClientPort gitLabClient
    ) {
        this.csrRepository = csrRepository;
        this.credentialRepository = credentialRepository;
        this.areaRepository = areaRepository;
        this.encryptor = encryptor;
        this.gitLabClient = gitLabClient;
    }

    @Transactional(readOnly = true)
    public List<CsrView> listByArea(AreaCode areaCode) {
        return csrRepository.findByAreaCodeOrderByUpdatedAtDesc(areaCode.value()).stream()
                .map(this::toView)
                .toList();
    }

    @Transactional
    public CsrView saveCsr(
            Member actor,
            AreaCode areaCode,
            String csrNumber,
            String title,
            String description,
            String status,
            List<UUID> ticketIds,
            List<UUID> workRequestIds
    ) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        String cleanNumber = csrNumber.trim().toUpperCase();
        Instant now = Instant.now();
        CsrJpaEntity entity = csrRepository.findByCsrNumber(cleanNumber)
                .map(existing -> {
                    existing.setTitle(title.trim());
                    existing.setDescription(description == null ? "" : description.trim());
                    if (status != null && !status.isBlank()) existing.setStatus(status);
                    existing.setUpdatedAt(now);
                    return existing;
                })
                .orElseGet(() -> new CsrJpaEntity(
                        UUID.randomUUID(),
                        areaCode.value(),
                        cleanNumber,
                        title.trim(),
                        description == null ? "" : description.trim(),
                        (status == null || status.isBlank()) ? "OPEN" : status,
                        actor.getId(),
                        now,
                        now
                ));

        CsrJpaEntity saved = csrRepository.save(entity);
        if (ticketIds != null) {
            csrRepository.clearLinkedTickets(saved.getId());
            for (UUID tid : ticketIds) {
                csrRepository.linkTicket(saved.getId(), tid);
            }
        }
        if (workRequestIds != null) {
            for (UUID wid : workRequestIds) {
                csrRepository.linkWorkRequest(saved.getId(), wid);
            }
        }
        return toView(saved);
    }

    @Transactional(readOnly = true)
    public List<GitLabCredentialStatusView> listGitLabCredentials(AreaCode areaCode) {
        return credentialRepository.findByAreaCode(areaCode.value()).stream()
                .map(c -> new GitLabCredentialStatusView(c.getProjectCode(), c.getBaseUrl(), c.getProjectPath(), true))
                .toList();
    }

    @Transactional
    public GitLabCredentialStatusView saveGitLabCredential(
            AreaCode areaCode,
            String projectCode,
            String baseUrl,
            String projectPath,
            String rawToken
    ) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        String cleanCode = projectCode.trim().toUpperCase();
        AesGcmTokenEncryptor.EncryptedPayload encrypted = encryptor.encrypt(rawToken.trim());
        Instant now = Instant.now();

        GitLabCredentialJpaEntity entity = credentialRepository
                .findByAreaCodeAndProjectCode(areaCode.value(), cleanCode)
                .map(existing -> {
                    existing.setBaseUrl(baseUrl.trim());
                    existing.setProjectPath(projectPath.trim());
                    existing.setEncryptedToken(encrypted.cipherTextBase64());
                    existing.setIv(encrypted.ivBase64());
                    existing.setUpdatedAt(now);
                    return existing;
                })
                .orElseGet(() -> new GitLabCredentialJpaEntity(
                        UUID.randomUUID(),
                        areaCode.value(),
                        cleanCode,
                        baseUrl.trim(),
                        projectPath.trim(),
                        encrypted.cipherTextBase64(),
                        encrypted.ivBase64(),
                        now
                ));

        credentialRepository.save(entity);
        return new GitLabCredentialStatusView(cleanCode, entity.getBaseUrl(), entity.getProjectPath(), true);
    }

    @Transactional(readOnly = true)
    public List<GitLabClientPort.GitLabCsrPreviewItem> previewGitLab(AreaCode areaCode, String projectCode) {
        String cleanCode = projectCode.trim().toUpperCase();
        GitLabCredentialJpaEntity cred = credentialRepository
                .findByAreaCodeAndProjectCode(areaCode.value(), cleanCode)
                .orElseThrow(() -> DomainException.badRequest("GITLAB_NOT_CONFIGURED", "Configura primero el token de GitLab para " + cleanCode));

        String token = resolveToken(cleanCode, cred);
        return gitLabClient.fetchProjectIssues(cred.getBaseUrl(), cred.getProjectPath(), token);
    }

    private String resolveToken(String projectCode, GitLabCredentialJpaEntity cred) {
        String envName = "OP".equals(projectCode) ? "FMS_GITLAB_OPERATOR_TOKEN" : "FMS_GITLAB_CORE_TOKEN";
        String envVal = System.getenv(envName);
        if (envVal != null && !envVal.isBlank()) {
            return envVal.trim();
        }
        return encryptor.decrypt(cred.getEncryptedToken(), cred.getIv());
    }

    private CsrView toView(CsrJpaEntity e) {
        return new CsrView(
                e.getId(),
                e.getAreaCode(),
                e.getCsrNumber(),
                e.getTitle(),
                e.getDescription(),
                e.getStatus(),
                csrRepository.findLinkedTicketIds(e.getId()),
                csrRepository.findLinkedWorkRequestIds(e.getId()),
                e.getUpdatedAt()
        );
    }
}
