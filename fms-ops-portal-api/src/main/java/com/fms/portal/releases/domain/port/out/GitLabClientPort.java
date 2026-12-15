package com.fms.portal.releases.domain.port.out;

import java.util.List;

public interface GitLabClientPort {

    record GitLabCsrPreviewItem(
            String csrNumber,
            String title,
            String description,
            String webUrl,
            Long milestoneId,
            Long issueIid
    ) {}

    List<GitLabCsrPreviewItem> fetchProjectIssues(String baseUrl, String projectPath, String privateToken);
}
