package com.fms.portal.dashboard.infrastructure.adapter.in.web;

import com.fms.portal.dashboard.application.service.DashboardService;
import com.fms.portal.identity.domain.model.Member;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/radar")
    public DashboardService.RadarView radar() {
        return dashboardService.getRadar();
    }

    @GetMapping("/my-workspace")
    public Map<String, List<DashboardService.MyWorkspaceItem>> myWorkspace(Authentication authentication) {
        Member actor = (Member) authentication.getPrincipal();
        return Map.of("items", dashboardService.getMyWorkspace(actor));
    }
}
