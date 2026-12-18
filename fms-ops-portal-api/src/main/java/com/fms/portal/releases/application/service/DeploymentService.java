package com.fms.portal.releases.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.releases.domain.model.ReleaseReadinessEvaluator;
import com.fms.portal.releases.domain.port.out.ReleaseNotesGeneratorPort;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.*;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import com.fms.portal.tickets.domain.model.TicketWorkflowState;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.SpringDataTicketAssignmentRepository;
import com.fms.portal.tickets.infrastructure.adapter.out.persistence.SpringDataTicketRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class DeploymentService {

    public record ChecklistItemView(UUID id, String phase, String label, boolean checked) {}

    public record DeploymentView(
            UUID id,
            String areaCode,
            String version,
            String environment,
            String description,
            UUID ownerId,
            String ownerName,
            LocalDate plannedDate,
            String status,
            String readinessStatus,
            String readinessSummary,
            List<UUID> linkedCsrIds,
            List<ChecklistItemView> checklist
    ) {}

    public record ReleaseNotesOptions(
            boolean includeSummary,
            boolean includeCsrs,
            boolean includeTickets,
            boolean includeUat,
            boolean includeRollback,
            String customNote
    ) {}

    private final SpringDataDeploymentRepository deploymentRepository;
    private final SpringDataDeploymentChecklistRepository checklistRepository;
    private final SpringDataCsrRepository csrRepository;
    private final SpringDataWorkRequestRepository workRequestRepository;
    private final SpringDataTicketAssignmentRepository ticketAssignmentRepository;
    private final SpringDataTicketRepository ticketRepository;
    private final AreaRepositoryPort areaRepository;
    private final MemberRepositoryPort memberRepository;
    private final ReleaseNotesGeneratorPort releaseNotesGenerator;

    public DeploymentService(
            SpringDataDeploymentRepository deploymentRepository,
            SpringDataDeploymentChecklistRepository checklistRepository,
            SpringDataCsrRepository csrRepository,
            SpringDataWorkRequestRepository workRequestRepository,
            SpringDataTicketAssignmentRepository ticketAssignmentRepository,
            SpringDataTicketRepository ticketRepository,
            AreaRepositoryPort areaRepository,
            MemberRepositoryPort memberRepository,
            ReleaseNotesGeneratorPort releaseNotesGenerator
    ) {
        this.deploymentRepository = deploymentRepository;
        this.checklistRepository = checklistRepository;
        this.csrRepository = csrRepository;
        this.workRequestRepository = workRequestRepository;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.ticketRepository = ticketRepository;
        this.areaRepository = areaRepository;
        this.memberRepository = memberRepository;
        this.releaseNotesGenerator = releaseNotesGenerator;
    }

    @Transactional(readOnly = true)
    public List<DeploymentView> listByArea(AreaCode areaCode) {
        return deploymentRepository.findByAreaCodeOrderByPlannedDateDesc(areaCode.value()).stream()
                .map(this::toView)
                .toList();
    }

    @Transactional
    public DeploymentView create(
            Member actor,
            AreaCode areaCode,
            String version,
            String environment,
            String description,
            LocalDate plannedDate,
            List<UUID> csrIds
    ) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area no existe: " + areaCode.value());
        }
        Instant now = Instant.now();
        UUID depId = UUID.randomUUID();
        DeploymentJpaEntity entity = deploymentRepository.save(new DeploymentJpaEntity(
                depId,
                areaCode.value(),
                version.trim(),
                environment.trim().toUpperCase(),
                description == null ? "" : description.trim(),
                actor.getId(),
                plannedDate == null ? LocalDate.now() : plannedDate,
                "SCHEDULED",
                "AMBER",
                "Evaluando preparacion...",
                now,
                now
        ));

        if (csrIds != null) {
            for (UUID csrId : csrIds) {
                deploymentRepository.linkCsr(depId, csrId);
            }
        }

        // Default Pre/Post checklist
        checklistRepository.save(new DeploymentChecklistJpaEntity(UUID.randomUUID(), depId, "PRE", "Pruebas UAT aprobadas por referente funcional", false, null, null));
        checklistRepository.save(new DeploymentChecklistJpaEntity(UUID.randomUUID(), depId, "PRE", "Validacion previa en ambiente Educacion completada", false, null, null));
        checklistRepository.save(new DeploymentChecklistJpaEntity(UUID.randomUUID(), depId, "PRE", "Notas de la version (.docx) revisadas", false, null, null));
        checklistRepository.save(new DeploymentChecklistJpaEntity(UUID.randomUUID(), depId, "POST", "Verificacion post-despliegue en monitoreo", false, null, null));

        return toView(recalculateAndSave(entity));
    }

    @Transactional
    public DeploymentView toggleChecklistItem(Member actor, UUID deploymentId, UUID itemId) {
        DeploymentJpaEntity dep = deploymentRepository.findById(deploymentId)
                .orElseThrow(() -> DomainException.notFound("DEPLOYMENT_NOT_FOUND", "Despliegue no encontrado."));
        DeploymentChecklistJpaEntity item = checklistRepository.findById(itemId)
                .orElseThrow(() -> DomainException.notFound("CHECKLIST_ITEM_NOT_FOUND", "Item de checklist no encontrado."));

        item.setChecked(!item.isChecked());
        item.setCheckedBy(item.isChecked() ? actor.getId() : null);
        item.setCheckedAt(item.isChecked() ? Instant.now() : null);
        checklistRepository.save(item);

        return toView(recalculateAndSave(dep));
    }

    @Transactional
    public DeploymentView updateStatus(UUID deploymentId, String status) {
        DeploymentJpaEntity dep = deploymentRepository.findById(deploymentId)
                .orElseThrow(() -> DomainException.notFound("DEPLOYMENT_NOT_FOUND", "Despliegue no encontrado."));
        dep.setStatus(status.trim().toUpperCase());
        dep.setUpdatedAt(Instant.now());
        return toView(deploymentRepository.save(dep));
    }

    @Transactional
    public void recalculateAreaDeployments(AreaCode areaCode) {
        for (DeploymentJpaEntity dep : deploymentRepository.findByAreaCodeOrderByPlannedDateDesc(areaCode.value())) {
            if (!"COMPLETED".equals(dep.getStatus())) {
                recalculateAndSave(dep);
            }
        }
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
                    ticketRepository.findById(tid).ifPresent(t ->
                            ticketLines.add(t.getTicketNumber() + " · " + t.getSubject() + " (" + csr.getCsrNumber() + ")")
                    );
                }
                for (UUID wid : csrRepository.findLinkedWorkRequestIds(csrId)) {
                    workRequestRepository.findById(wid).ifPresent(w ->
                            uatLines.add(w.getCode() + " [" + w.getSection() + "] — " + w.getTitle() + " (" + w.getStatus() + ")")
                    );
                }
            });
        }

        String ownerName = dep.getOwnerId() == null
                ? "Equipo " + dep.getAreaCode()
                : memberRepository.findById(dep.getOwnerId()).map(Member::getDisplayName).orElse("Responsable");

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

    private DeploymentJpaEntity recalculateAndSave(DeploymentJpaEntity dep) {
        List<UUID> csrIds = deploymentRepository.findLinkedCsrIds(dep.getId());
        List<TicketWorkflowState> ticketStates = new ArrayList<>();
        List<String> uatStatuses = new ArrayList<>();

        for (UUID csrId : csrIds) {
            for (UUID ticketId : csrRepository.findLinkedTicketIds(csrId)) {
                ticketAssignmentRepository.findByTicketIdAndAreaCode(ticketId, dep.getAreaCode())
                        .ifPresent(a -> ticketStates.add(TicketWorkflowState.valueOf(a.getWorkflowState())));
            }
            for (UUID reqId : csrRepository.findLinkedWorkRequestIds(csrId)) {
                workRequestRepository.findById(reqId)
                        .filter(w -> "UAT".equals(w.getSection()))
                        .ifPresent(w -> uatStatuses.add(w.getStatus()));
            }
        }

        int uncheckedPre = (int) checklistRepository.findByDeploymentIdOrderByPhaseDescLabelAsc(dep.getId()).stream()
                .filter(c -> "PRE".equals(c.getPhase()) && !c.isChecked())
                .count();

        ReleaseReadinessEvaluator.EvaluationResult eval = ReleaseReadinessEvaluator.evaluate(
                new ReleaseReadinessEvaluator.EvaluationInput(csrIds.size(), ticketStates, uatStatuses, uncheckedPre)
        );
        dep.setReadinessStatus(eval.status().name());
        dep.setReadinessSummary(eval.summary());
        dep.setUpdatedAt(Instant.now());
        return deploymentRepository.save(dep);
    }

    private DeploymentView toView(DeploymentJpaEntity d) {
        String ownerName = d.getOwnerId() == null
                ? null
                : memberRepository.findById(d.getOwnerId()).map(Member::getDisplayName).orElse(null);
        List<ChecklistItemView> checklist = checklistRepository.findByDeploymentIdOrderByPhaseDescLabelAsc(d.getId())
                .stream()
                .map(c -> new ChecklistItemView(c.getId(), c.getPhase(), c.getLabel(), c.isChecked()))
                .toList();
        return new DeploymentView(
                d.getId(), d.getAreaCode(), d.getVersion(), d.getEnvironment(), d.getDescription(),
                d.getOwnerId(), ownerName, d.getPlannedDate(), d.getStatus(),
                d.getReadinessStatus(), d.getReadinessSummary(),
                deploymentRepository.findLinkedCsrIds(d.getId()), checklist
        );
    }
}
