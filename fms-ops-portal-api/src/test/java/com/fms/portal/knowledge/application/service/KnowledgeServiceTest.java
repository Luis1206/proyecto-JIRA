package com.fms.portal.knowledge.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.MemberDirectoryPort;
import com.fms.portal.knowledge.domain.model.KnowledgeDocument;
import com.fms.portal.knowledge.domain.port.out.KnowledgeDocRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class KnowledgeServiceTest {

    @Mock
    private KnowledgeDocRepositoryPort repository;
    @Mock
    private MemberDirectoryPort memberDirectory;

    private KnowledgeService service;
    private Member actor;

    @BeforeEach
    void setUp() {
        service = new KnowledgeService(repository, memberDirectory);
        actor = Member.create("luis", "Luis Munoz", "hash", Role.LEADER, AreaCode.of("FTS"), false);
    }

    @Test
    void createShouldNormalizeAndPersistDocument() {
        when(repository.save(any(KnowledgeDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        when(memberDirectory.findAllDisplayNames()).thenReturn(Map.of(actor.getId(), actor.getDisplayName()));

        var view = service.create(
                actor, "GENERAL", "onboarding", "Guia FMS", "Resumen",
                "PDF", "guia.pdf", "v1.0", true, true, List.of("1. Intro")
        );

        assertThat(view.areaCode()).isNull();
        assertThat(view.category()).isEqualTo("ONBOARDING");
        assertThat(view.authorName()).isEqualTo("Luis Munoz");
        assertThat(view.pinned()).isTrue();
        verify(repository).save(any(KnowledgeDocument.class));
    }

    @Test
    void togglePinShouldFlipPinnedFlag() {
        KnowledgeDocument doc = KnowledgeDocument.create(
                "FTS", "MANUAL", "Smart Operator", "Guia", "PDF", "op.pdf", "v1.0", false, false, List.of(), actor.getId()
        );
        when(repository.findById(doc.getId())).thenReturn(Optional.of(doc));
        when(repository.save(any(KnowledgeDocument.class))).thenAnswer(inv -> inv.getArgument(0));
        when(memberDirectory.findAllDisplayNames()).thenReturn(Map.of(actor.getId(), actor.getDisplayName()));

        var updated = service.togglePin(doc.getId());

        assertThat(updated.pinned()).isTrue();
    }

    @Test
    void deleteShouldThrowNotFoundWhenMissing() {
        UUID missingId = UUID.randomUUID();
        when(repository.existsById(missingId)).thenReturn(false);

        assertThatThrownBy(() -> service.delete(missingId))
                .isInstanceOf(DomainException.class)
                .hasMessageContaining("Documento no encontrado");
    }
}
