package com.fms.portal.releases.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.releases.domain.model.WorkRequestStatusChangedEvent;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.SpringDataWorkRequestRepository;
import com.fms.portal.releases.infrastructure.adapter.out.persistence.WorkRequestJpaEntity;
import com.fms.portal.shared.domain.AreaCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkRequestServiceTest {

    @Mock private SpringDataWorkRequestRepository repository;
    @Mock private AreaRepositoryPort areaRepository;
    @Mock private ApplicationEventPublisher eventPublisher;

    private WorkRequestService service;

    @BeforeEach
    void setUp() {
        service = new WorkRequestService(repository, areaRepository, eventPublisher);
    }

    @Test
    void updateStatus_toApproved_publishesDomainEvent() {
        UUID id = UUID.randomUUID();
        Member actor = Member.create("ana", "Ana QA", "h", Role.MEMBER, AreaCode.of("FTS"), false);
        WorkRequestJpaEntity entity = new WorkRequestJpaEntity(
                id, "FTS", "UAT", "UAT-089", "Validacion km vacios", "PENDING", actor.getId(), "", Instant.now(), Instant.now()
        );
        when(repository.findById(id)).thenReturn(Optional.of(entity));
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        WorkRequestService.WorkRequestView updated = service.updateStatus(actor, id, "APPROVED", "Aprobado en Edu");

        assertThat(updated.status()).isEqualTo("APPROVED");
        verify(eventPublisher).publishEvent(any(WorkRequestStatusChangedEvent.class));
    }
}
