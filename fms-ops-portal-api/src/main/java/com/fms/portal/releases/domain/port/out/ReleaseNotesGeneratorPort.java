package com.fms.portal.releases.domain.port.out;

import java.util.List;

public interface ReleaseNotesGeneratorPort {

    record ReleaseNotesData(
            String areaCode,
            String version,
            String environment,
            String plannedDate,
            String ownerName,
            String status,
            String description,
            String customNote,
            List<String> csrs,
            List<String> tickets,
            List<String> uatItems,
            boolean includeSummary,
            boolean includeCsrs,
            boolean includeTickets,
            boolean includeUat,
            boolean includeRollback
    ) {}

    byte[] generate(ReleaseNotesData data);
}
