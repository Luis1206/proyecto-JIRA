package com.fms.portal.releases.infrastructure.adapter.out.gitlab;

import com.fms.portal.releases.domain.port.out.GitLabClientPort;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@Component
public class GitLabRestClientAdapter implements GitLabClientPort {

    private final RestClient restClient = RestClient.builder().build();

    @Override
    public List<GitLabCsrPreviewItem> fetchProjectIssues(String baseUrl, String projectPath, String privateToken) {
        String normalizedBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        String encodedPath = URLEncoder.encode(projectPath.replaceAll("^/+|/+$", ""), StandardCharsets.UTF_8);
        String url = normalizedBase + "/api/v4/projects/" + encodedPath + "/issues?per_page=30&order_by=updated_at";

        try {
            List<Map<String, Object>> issues = restClient.get()
                    .uri(url)
                    .header("PRIVATE-TOKEN", privateToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (issues == null) return List.of();

            return issues.stream().map(issue -> {
                Long iid = issue.get("iid") instanceof Number n ? n.longValue() : null;
                String title = String.valueOf(issue.getOrDefault("title", "(Sin titulo)"));
                String desc = issue.get("description") == null ? "" : String.valueOf(issue.get("description"));
                String webUrl = String.valueOf(issue.getOrDefault("web_url", ""));
                Long milestoneId = null;
                if (issue.get("milestone") instanceof Map<?, ?> ms && ms.get("id") instanceof Number n) {
                    milestoneId = n.longValue();
                }
                String csrNumber = "CSR-GL-" + (iid != null ? iid : System.currentTimeMillis() % 10000);
                return new GitLabCsrPreviewItem(csrNumber, title, desc, webUrl, milestoneId, iid);
            }).toList();
        } catch (Exception e) {
            throw DomainException.badRequest("GITLAB_FETCH_FAILED", "No se pudo consultar GitLab API v4: " + e.getMessage());
        }
    }
}
