package com.fms.portal.releases.application.service;

import com.fms.portal.identity.domain.port.in.MemberDirectoryPort;
import com.fms.portal.releases.domain.port.out.ReleaseNotesGeneratorPort;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.DeploymentJpaEntity;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.SpringDataCsrRepository;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.SpringDataDeploymentRepository;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.SpringDataWorkRequestRepository;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.domain.port.in.TicketQueryPort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class ReleaseNotesExportService {

    public record ReleaseNotesOptions(
            boolean includeSummary,
            boolean includeCsrs,
            boolean includeTickets,
            boolean includeUat,
            boolean includeRollback,
            String customNote
    ) {}

    private final SpringDataDeploymentRepository deploymentRepository;
    private final SpringDataCsrRepository csrRepository;
    private final SpringDataWorkRequestRepository workRequestRepository;
    private final TicketQueryPort ticketQueryPort;
    private final MemberDirectoryPort memberDirectory;
    private final ReleaseNotesGeneratorPort releaseNotesGenerator;

    public ReleaseNotesExportService(
            SpringDataDeploymentRepository deploymentRepository,
            SpringDataCsrRepository csrRepository,
            SpringDataWorkRequestRepository workRequestRepository,
            TicketQueryPort ticketQueryPort,
            MemberDirectoryPort memberDirectory,
            ReleaseNotesGeneratorPort releaseNotesGenerator
    ) {
        this.deploymentRepository = deploymentRepository;
        this.csrRepository = csrRepository;
        this.workRequestRepository = workRequestRepository;
        this.ticketQueryPort = ticketQueryPort;
        this.memberDirectory = memberDirectory;
        this.releaseNotesGenerator = releaseNotesGenerator;
    }

    @Transactional(readOnly = true)
    public byte[] generateReleaseNotesDocx(UUID deploymentId, ReleaseNotesOptions options) {
        DeploymentJpaEntity dep = deploymentRepository.findById(deploymentId)
                .orElseThrow(() -> DomainException.notFound("DEPLOYMENT_NOT_FOUND", "Despliegue no encontrado."));

        List<UUID> csrIds = deploymentRepository.findLinkedCsrIds(dep.getId());
        List<String> csrLines = new ArrayList<>();
        List<String> ticketLines = new ArrayList<>();
        List<String> uatLines = new ArrayList<>();

        for (UUID csrId : csrIds) {
            csrRepository.findById(csrId).ifPresent(csr -> {
                csrLines.add(csr.getCsrNumber() + " — " + csr.getTitle());
                for (UUID tid : csrRepository.findLinkedTicketIds(csrId)) {
                    ticketQueryPort.findTicketById(tid).ifPresent(t ->
                            ticketLines.add(t.ticketNumber() + " · " + t.subject() + " (" + csr.getCsrNumber() + ")")
                    );
                }
                for (UUID wid : csrRepository.findLinkedWorkRequestIds(csrId)) {
                    workRequestRepository.findById(wid).ifPresent(w ->
                            uatLines.add(w.getCode() + " [" + w.getSection() + "] — " + w.getTitle() + " (" + w.getStatus() + ")")
                    );
                }
            });
        }

        String ownerName = memberDirectory.findDisplayNameById(dep.getOwnerId(), "Equipo " + dep.getAreaCode());

        return releaseNotesGenerator.generate(new ReleaseNotesGeneratorPort.ReleaseNotesData(
                dep.getAreaCode(),
                dep.getVersion(),
                dep.getEnvironment(),
                dep.getPlannedDate().toString(),
                ownerName,
                dep.getStatus(),
                dep.getDescription(),
                options.customNote(),
                csrLines,
                ticketLines,
                uatLines,
                options.includeSummary(),
                options.includeCsrs(),
                options.includeTickets(),
                options.includeUat(),
                options.includeRollback()
        ));
    }
}
