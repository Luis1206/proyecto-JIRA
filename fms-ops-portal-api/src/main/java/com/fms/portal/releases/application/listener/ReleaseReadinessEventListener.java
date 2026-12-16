package com.fms.portal.releases.application.listener;

import com.fms.portal.releases.application.service.DeploymentService;
import com.fms.portal.releases.domain.model.WorkRequestStatusChangedEvent;
import com.fms.portal.tickets.domain.model.TicketStateChangedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class ReleaseReadinessEventListener {

    private final DeploymentService deploymentService;

    public ReleaseReadinessEventListener(DeploymentService deploymentService) {
        this.deploymentService = deploymentService;
    }

    @EventListener
    public void onTicketStateChanged(TicketStateChangedEvent event) {
        deploymentService.recalculateAreaDeployments(event.areaCode());
    }

    @EventListener
    public void onWorkRequestStatusChanged(WorkRequestStatusChangedEvent event) {
        deploymentService.recalculateAreaDeployments(event.areaCode());
    }
}
