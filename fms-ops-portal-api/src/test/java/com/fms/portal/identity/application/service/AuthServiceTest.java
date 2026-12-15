package com.fms.portal.identity.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.AuthUseCase;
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

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private MemberRepositoryPort memberRepository;
    @Mock
    private SessionRepositoryPort sessionRepository;
    @Mock
    private PasswordHasherPort passwordHasher;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(memberRepository, sessionRepository, passwordHasher, 12);
    }

    @Test
    void login_validCredentials_issuesOpaqueSession() {
        Member member = Member.create("luis", "Luis Munoz", "hashed-pw", Role.MEMBER, AreaCode.of("FTS"), false);
        when(memberRepository.findByUsername("luis")).thenReturn(Optional.of(member));
        when(passwordHasher.matches("SuperSecret123", "hashed-pw")).thenReturn(true);

        AuthUseCase.LoginResult result = authService.login("  LUIS ", "SuperSecret123");

        assertThat(result.member().getUsername()).isEqualTo("luis");
        assertThat(result.rawSessionToken()).isNotBlank();
        verify(sessionRepository).save(any());
    }

    @Test
    void login_wrongPassword_throws401() {
        Member member = Member.create("luis", "Luis Munoz", "hashed-pw", Role.MEMBER, AreaCode.of("FTS"), false);
        when(memberRepository.findByUsername("luis")).thenReturn(Optional.of(member));
        when(passwordHasher.matches("wrong", "hashed-pw")).thenReturn(false);

        assertThatThrownBy(() -> authService.login("luis", "wrong"))
                .isInstanceOf(DomainException.class)
                .satisfies(ex -> assertThat(((DomainException) ex).getHttpStatus()).isEqualTo(401));
    }

    @Test
    void changeOwnPassword_clearsMustChangeFlagAndRotatesSessions() {
        Member member = Member.create("admin", "Admin", "old-hash", Role.ADMIN, AreaCode.of("FTS"), true);
        when(passwordHasher.matches("OldPass1234", "old-hash")).thenReturn(true);
        when(passwordHasher.matches("NewStrongPass123", "old-hash")).thenReturn(false);
        when(passwordHasher.hash("NewStrongPass123")).thenReturn("new-hash");
        when(memberRepository.save(any(Member.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthUseCase.LoginResult result = authService.changeOwnPassword(member, "OldPass1234", "NewStrongPass123");

        assertThat(result.member().isMustChangePassword()).isFalse();
        verify(sessionRepository).deleteAllByMemberId(member.getId());
        verify(sessionRepository).save(any());
    }

    @Test
    void bootstrapAdminIfEmpty_createsAdminOnlyWhenDatabaseIsEmpty() {
        when(memberRepository.count()).thenReturn(0L);
        when(passwordHasher.hash(anyString())).thenReturn("hashed-temp");
        when(memberRepository.save(any(Member.class))).thenAnswer(inv -> inv.getArgument(0));

        Optional<AuthUseCase.BootstrapResult> result = authService.bootstrapAdminIfEmpty();

        assertThat(result).isPresent();
        assertThat(result.get().username()).isEqualTo("admin");
        assertThat(result.get().temporaryPassword()).hasSizeGreaterThanOrEqualTo(18);
    }
}
