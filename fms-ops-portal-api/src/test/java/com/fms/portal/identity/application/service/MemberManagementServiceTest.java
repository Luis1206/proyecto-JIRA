package com.fms.portal.identity.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.MemberManagementUseCase;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.identity.domain.port.out.PasswordHasherPort;
import com.fms.portal.identity.domain.port.out.SessionRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemberManagementServiceTest {

    @Mock
    private MemberRepositoryPort memberRepository;
    @Mock
    private AreaRepositoryPort areaRepository;
    @Mock
    private SessionRepositoryPort sessionRepository;
    @Mock
    private PasswordHasherPort passwordHasher;

    private MemberManagementService service;

    @BeforeEach
    void setUp() {
        service = new MemberManagementService(memberRepository, areaRepository, sessionRepository, passwordHasher);
    }

    @Test
    void leader_canCreateMemberInOwnArea() {
        Member leaderFts = Member.create("nestor", "Nestor", "h", Role.LEADER, AreaCode.of("FTS"), false);
        when(areaRepository.existsByCode(AreaCode.of("FTS"))).thenReturn(true);
        when(memberRepository.existsByUsername("ana")).thenReturn(false);
        when(passwordHasher.hash("Password1234")).thenReturn("hashed");
        when(memberRepository.save(any(Member.class))).thenAnswer(inv -> inv.getArgument(0));

        Member created = service.createMember(
                leaderFts,
                new MemberManagementUseCase.CreateMemberCommand("ana", "Ana", "Password1234", Role.MEMBER, AreaCode.of("FTS"))
        );

        assertThat(created.getUsername()).isEqualTo("ana");
        assertThat(created.getAreaCode()).isEqualTo(AreaCode.of("FTS"));
    }

    @Test
    void leader_cannotCreateMemberInAnotherArea() {
        Member leaderFts = Member.create("nestor", "Nestor", "h", Role.LEADER, AreaCode.of("FTS"), false);

        assertThatThrownBy(() -> service.createMember(
                leaderFts,
                new MemberManagementUseCase.CreateMemberCommand("carlos", "Carlos", "Password1234", Role.MEMBER, AreaCode.of("PSDS"))
        ))
                .isInstanceOf(DomainException.class)
                .satisfies(ex -> {
                    DomainException de = (DomainException) ex;
                    assertThat(de.getHttpStatus()).isEqualTo(403);
                    assertThat(de.getCode()).isEqualTo("CROSS_AREA_FORBIDDEN");
                });
    }

    @Test
    void leader_cannotCreateAdminUser() {
        Member leaderFts = Member.create("nestor", "Nestor", "h", Role.LEADER, AreaCode.of("FTS"), false);

        assertThatThrownBy(() -> service.createMember(
                leaderFts,
                new MemberManagementUseCase.CreateMemberCommand("boss", "Boss", "Password1234", Role.ADMIN, AreaCode.of("FTS"))
        ))
                .isInstanceOf(DomainException.class)
                .satisfies(ex -> {
                    DomainException de = (DomainException) ex;
                    assertThat(de.getHttpStatus()).isEqualTo(403);
                    assertThat(de.getCode()).isEqualTo("ROLE_ESCALATION_FORBIDDEN");
                });
    }

    @Test
    void leader_listMembers_seesOnlyOwnArea() {
        Member leaderFts = Member.create("nestor", "Nestor", "h", Role.LEADER, AreaCode.of("FTS"), false);
        Member m1 = Member.create("luis", "Luis", "h", Role.MEMBER, AreaCode.of("FTS"), false);
        Member m2 = Member.create("ana", "Ana", "h", Role.MEMBER, AreaCode.of("PSDS"), false);
        when(memberRepository.findAll()).thenReturn(List.of(leaderFts, m1, m2));

        List<Member> visible = service.listMembers(leaderFts);

        assertThat(visible).extracting(Member::getUsername).containsExactly("nestor", "luis");
    }
}
