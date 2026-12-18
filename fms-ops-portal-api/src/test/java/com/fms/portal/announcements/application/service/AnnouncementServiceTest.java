package com.fms.portal.announcements.application.service;

import com.fms.portal.announcements.domain.model.Announcement;
import com.fms.portal.announcements.domain.model.AnnouncementComment;
import com.fms.portal.announcements.domain.port.out.AnnouncementRepositoryPort;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AnnouncementServiceTest {

    @Mock
    private AnnouncementRepositoryPort repository;
    @Mock
    private MemberRepositoryPort memberRepository;

    private AnnouncementService service;
    private Member leader;
    private Member admin;
    private Member member;

    @BeforeEach
    void setUp() {
        service = new AnnouncementService(repository, memberRepository);
        leader = Member.create("leader", "Lider FTS", "hash", Role.LEADER, AreaCode.of("FTS"), false);
        admin = Member.create("admin", "Admin FMS", "hash", Role.ADMIN, AreaCode.of("FTS"), false);
        member = Member.create("member", "Miembro FTS", "hash", Role.MEMBER, AreaCode.of("FTS"), false);
    }

    @Test
    void adminCannotCreateAnnouncement() {
        assertThatThrownBy(() -> service.create(admin, "Titulo", "Cuerpo", "HIGH", "GENERAL", "GLOBAL", null, false, true))
                .isInstanceOf(DomainException.class)
                .hasMessageContaining("LEADER");
        verify(repository, never()).save(any(Announcement.class));
    }

    @Test
    void memberCannotDeleteAnnouncement() {
        assertThatThrownBy(() -> service.delete(member, UUID.randomUUID()))
                .isInstanceOf(DomainException.class)
                .hasMessageContaining("LEADER");
        verify(repository, never()).deleteById(any());
    }

    @Test
    void leaderCanDeleteAnnouncement() {
        UUID id = UUID.randomUUID();
        service.delete(leader, id);
        verify(repository).deleteById(id);
    }

    @Test
    void memberCanCommentOnExistingAnnouncement() {
        UUID id = UUID.randomUUID();
        when(repository.existsById(id)).thenReturn(true);
        when(repository.saveComment(any(AnnouncementComment.class))).thenAnswer(inv -> inv.getArgument(0));

        var comment = service.addComment(member, id, "Entendido!");

        assertThat(comment.authorName()).isEqualTo("Miembro FTS");
        assertThat(comment.authorIsLeader()).isFalse();
        assertThat(comment.body()).isEqualTo("Entendido!");
    }
}
