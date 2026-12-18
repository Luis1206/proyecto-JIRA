package com.fms.portal.releases.domain.port.in;

import java.util.List;
import java.util.UUID;

public interface ReleaseQueryPort {

    record DeploymentSummary(
            UUID id,
            String areaCode,
            String version,
            String environment,
            String status,
            String readinessStatus
    ) {}

    record WorkRequestSummary(
            UUID id,
            String areaCode,
            String section,
            String status
    ) {}

    int countCsrsByArea(String areaCode);

    List<WorkRequestSummary> findWorkRequestsByAreaAndSection(String areaCode, String section);

    List<DeploymentSummary> findDeploymentsByArea(String areaCode);
}
