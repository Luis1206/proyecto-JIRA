package com.fms.portal.identity.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.MemberSession;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.AuthUseCase;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.identity.domain.port.out.PasswordHasherPort;
import com.fms.portal.identity.domain.port.out.SessionRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

@Service
public class AuthService implements AuthUseCase {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String DUMMY_HASH = "$2a$10$7EqJtq98hPqEX7fNZaFWoOHi6cR7bM/2x5z8n9fW9y1k6x5z8n9fW";

    private final MemberRepositoryPort memberRepository;
    private final SessionRepositoryPort sessionRepository;
    private final PasswordHasherPort passwordHasher;
    private final Duration sessionTtl;

    public AuthService(
            MemberRepositoryPort memberRepository,
            SessionRepositoryPort sessionRepository,
            PasswordHasherPort passwordHasher,
            @Value("${fms.security.session-ttl-hours:12}") long sessionTtlHours
    ) {
        this.memberRepository = memberRepository;
        this.sessionRepository = sessionRepository;
        this.passwordHasher = passwordHasher;
        this.sessionTtl = Duration.ofHours(sessionTtlHours);
    }

    @Override
    @Transactional
    public LoginResult login(String username, String rawPassword) {
        String normalized = Member.normalizeUsername(username);
        Optional<Member> found = memberRepository.findByUsername(normalized);

        if (found.isEmpty()) {
            passwordHasher.matches(rawPassword == null ? "" : rawPassword, DUMMY_HASH);
            log.warn("Login failed for unknown username '{}'", normalized);
            throw DomainException.unauthorized("INVALID_CREDENTIALS", "Usuario o contrasena incorrectos.");
        }

        Member member = found.get();
        boolean valid = rawPassword != null && passwordHasher.matches(rawPassword, member.getPasswordHash());
        if (!valid || !member.isActive()) {
            log.warn("Login rejected for user '{}' (active={})", member.getUsername(), member.isActive());
            throw DomainException.unauthorized("INVALID_CREDENTIALS", "Usuario o contrasena incorrectos.");
        }

        String rawToken = issueSession(member);
        log.info("Login succeeded for user '{}' (role={}, area={})", member.getUsername(), member.getRole(), member.getAreaCode().value());
        return new LoginResult(member, rawToken);
    }

    @Override
    @Transactional
    public void logout(String rawSessionToken) {
        if (rawSessionToken == null || rawSessionToken.isBlank()) {
            return;
        }
        sessionRepository.deleteByTokenHash(TokenUtil.sha256Hex(rawSessionToken));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Member> resolveSession(String rawSessionToken) {
        if (rawSessionToken == null || rawSessionToken.isBlank()) {
            return Optional.empty();
        }
        String tokenHash = TokenUtil.sha256Hex(rawSessionToken);
        return sessionRepository.findByTokenHash(tokenHash)
                .filter(session -> !session.isExpired(Instant.now()))
                .flatMap(session -> memberRepository.findById(session.memberId()))
                .filter(Member::isActive);
    }

    @Override
    @Transactional
    public LoginResult changeOwnPassword(Member currentMember, String currentPassword, String newPassword) {
        if (currentPassword == null || !passwordHasher.matches(currentPassword, currentMember.getPasswordHash())) {
            throw DomainException.badRequest("INVALID_CURRENT_PASSWORD", "La contrasena actual es incorrecta.");
        }
        Member.validateRawPassword(newPassword);
        if (passwordHasher.matches(newPassword, currentMember.getPasswordHash())) {
            throw DomainException.badRequest("PASSWORD_REUSED", "La nueva contrasena debe ser diferente a la actual.");
        }

        currentMember.changePassword(passwordHasher.hash(newPassword));
        Member saved = memberRepository.save(currentMember);

        sessionRepository.deleteAllByMemberId(saved.getId());
        String newToken = issueSession(saved);
        return new LoginResult(saved, newToken);
    }

    @Override
    @Transactional
    public Optional<BootstrapResult> bootstrapAdminIfEmpty() {
        if (memberRepository.count() > 0) {
            return Optional.empty();
        }
        String tempPassword = TokenUtil.generateOpaqueToken(18);
        Member admin = Member.create(
                "admin",
                "Administrador FMS",
                passwordHasher.hash(tempPassword),
                Role.ADMIN,
                AreaCode.of("FTS"),
                true
        );
        memberRepository.save(admin);
        return Optional.of(new BootstrapResult(admin.getUsername(), tempPassword));
    }

    private String issueSession(Member member) {
        Instant now = Instant.now();
        String rawToken = TokenUtil.generateOpaqueToken(32);
        MemberSession session = new MemberSession(
                TokenUtil.sha256Hex(rawToken),
                member.getId(),
                now.plus(sessionTtl),
                now
        );
        sessionRepository.save(session);
        return rawToken;
    }
}
