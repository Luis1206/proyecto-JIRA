package com.fms.portal.releases.infrastructure.adapter.out.persistence;

import com.fms.portal.releases.domain.port.in.ReleaseQueryPort;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ReleaseQueryAdapter implements ReleaseQueryPort {

    private final SpringDataCsrRepository csrRepository;
    private final SpringDataWorkRequestRepository workRequestRepository;
    private final SpringDataDeploymentRepository deploymentRepository;

    public ReleaseQueryAdapter(
            SpringDataCsrRepository csrRepository,
            SpringDataWorkRequestRepository workRequestRepository,
            SpringDataDeploymentRepository deploymentRepository
    ) {
        this.csrRepository = csrRepository;
        this.workRequestRepository = workRequestRepository;
        this.deploymentRepository = deploymentRepository;
    }

    @Override
    public int countCsrsByArea(String areaCode) {
        return csrRepository.findByAreaCodeOrderByUpdatedAtDesc(areaCode).size();
    }

    @Override
    public List<WorkRequestSummary> findWorkRequestsByAreaAndSection(String areaCode, String section) {
        return workRequestRepository.findByAreaCodeAndSectionOrderByUpdatedAtDesc(areaCode, section).stream()
                .map(w -> new WorkRequestSummary(w.getId(), w.getAreaCode(), w.getSection(), w.getStatus()))
                .toList();
    }

    @Override
    public List<DeploymentSummary> findDeploymentsByArea(String areaCode) {
        return deploymentRepository.findByAreaCodeOrderByPlannedDateDesc(areaCode).stream()
                .map(d -> new DeploymentSummary(
                        d.getId(), d.getAreaCode(), d.getVersion(), d.getEnvironment(),
                        d.getStatus(), d.getReadinessStatus()
                ))
                .toList();
    }
}
