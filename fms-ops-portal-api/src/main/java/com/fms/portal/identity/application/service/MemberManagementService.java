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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class MemberManagementService implements MemberManagementUseCase {

    private static final Logger log = LoggerFactory.getLogger(MemberManagementService.class);

    private final MemberRepositoryPort memberRepository;
    private final AreaRepositoryPort areaRepository;
    private final SessionRepositoryPort sessionRepository;
    private final PasswordHasherPort passwordHasher;

    public MemberManagementService(
            MemberRepositoryPort memberRepository,
            AreaRepositoryPort areaRepository,
            SessionRepositoryPort sessionRepository,
            PasswordHasherPort passwordHasher
    ) {
        this.memberRepository = memberRepository;
        this.areaRepository = areaRepository;
        this.sessionRepository = sessionRepository;
        this.passwordHasher = passwordHasher;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Member> listMembers(Member actor) {
        List<Member> all = memberRepository.findAll();
        if (actor.getRole() == Role.ADMIN) {
            return all;
        }
        if (actor.getRole() == Role.LEADER) {
            return all.stream()
                    .filter(m -> m.belongsToArea(actor.getAreaCode()))
                    .toList();
        }
        return all.stream()
                .filter(Member::isActive)
                .toList();
    }

    @Override
    @Transactional
    public Member createMember(Member actor, CreateMemberCommand command) {
        List<AreaCode> requestedAreas = (command.areaCodes() != null && !command.areaCodes().isEmpty())
                ? command.areaCodes()
                : (command.areaCode() != null ? List.of(command.areaCode()) : List.of());

        if (requestedAreas.isEmpty()) {
            throw DomainException.badRequest("AREAS_REQUIRED", "Debes asignar al menos un area.");
        }

        for (AreaCode area : requestedAreas) {
            requireCanManageArea(actor, area, command.role());
            requireAreaExists(area);
        }

        String normalizedUsername = Member.normalizeUsername(command.username());
        if (memberRepository.existsByUsername(normalizedUsername)) {
            throw DomainException.conflict("USERNAME_TAKEN", "El usuario ya existe.");
        }
        Member.validateRawPassword(command.rawPassword());

        Member member = Member.create(
                normalizedUsername,
                command.displayName(),
                passwordHasher.hash(command.rawPassword()),
                command.role(),
                requestedAreas,
                true
        );
        Member saved = memberRepository.save(member);
        log.info("Member '{}' created by '{}' (role={}, areas={})",
                saved.getUsername(), actor.getUsername(), saved.getRole(), saved.getAreaCodes());
        return saved;
    }

    @Override
    @Transactional
    public Member updateMember(Member actor, UUID targetId, UpdateMemberCommand command) {
        Member target = memberRepository.findById(targetId)
                .orElseThrow(() -> DomainException.notFound("MEMBER_NOT_FOUND", "Miembro no encontrado."));

        List<AreaCode> requestedAreas = (command.areaCodes() != null && !command.areaCodes().isEmpty())
                ? command.areaCodes()
                : (command.areaCode() != null ? List.of(command.areaCode()) : null);
        Role effectiveRole = command.role() != null ? command.role() : target.getRole();

        requireCanManageArea(actor, target.getAreaCode(), target.getRole());

        if (requestedAreas != null) {
            for (AreaCode area : requestedAreas) {
                requireCanManageArea(actor, area, effectiveRole);
                requireAreaExists(area);
            }
        } else {
            requireCanManageArea(actor, target.getAreaCode(), effectiveRole);
        }

        target.updateProfile(command.displayName(), command.role(), requestedAreas, command.active());
        Member saved = memberRepository.save(target);

        if (Boolean.FALSE.equals(command.active())) {
            sessionRepository.deleteAllByMemberId(saved.getId());
            log.info("Member '{}' deactivated by '{}' and active sessions revoked", saved.getUsername(), actor.getUsername());
        } else {
            log.info("Member '{}' updated by '{}' (role={}, areas={}, active={})",
                    saved.getUsername(), actor.getUsername(), saved.getRole(), saved.getAreaCodes(), saved.isActive());
        }
        return saved;
    }

    @Override
    @Transactional
    public void resetMemberPassword(Member actor, UUID targetId, String newRawPassword) {
        Member target = memberRepository.findById(targetId)
                .orElseThrow(() -> DomainException.notFound("MEMBER_NOT_FOUND", "Miembro no encontrado."));

        requireCanManageArea(actor, target.getAreaCode(), target.getRole());
        Member.validateRawPassword(newRawPassword);

        Member updated = new Member(
                target.getId(),
                target.getUsername(),
                target.getDisplayName(),
                passwordHasher.hash(newRawPassword),
                target.getRole(),
                target.getAreaCode(),
                target.getAreaCodes(),
                true,
                target.isActive(),
                target.getCreatedAt(),
                java.time.Instant.now()
        );
        memberRepository.save(updated);
        sessionRepository.deleteAllByMemberId(target.getId());
        log.info("Temporary password reset for '{}' by '{}' and sessions revoked", target.getUsername(), actor.getUsername());
    }

    private void requireCanManageArea(Member actor, AreaCode targetArea, Role targetRole) {
        if (actor.getRole() == Role.ADMIN) {
            return;
        }
        if (actor.getRole() == Role.LEADER) {
            if (!actor.getAreaCode().equals(targetArea)) {
                throw DomainException.forbidden(
                        "CROSS_AREA_FORBIDDEN",
                        "Un lider solo puede gestionar miembros de su propia area (" + actor.getAreaCode().value() + ")."
                );
            }
            if (targetRole == Role.ADMIN) {
                throw DomainException.forbidden(
                        "ROLE_ESCALATION_FORBIDDEN",
                        "Un lider no puede crear ni modificar usuarios con rol ADMIN."
                );
            }
            return;
        }
        throw DomainException.forbidden("MEMBER_MANAGEMENT_FORBIDDEN", "No tienes permisos para gestionar miembros.");
    }

    private void requireAreaExists(AreaCode areaCode) {
        if (!areaRepository.existsByCode(areaCode)) {
            throw DomainException.badRequest("AREA_NOT_FOUND", "El area especificada no existe: " + areaCode.value());
        }
    }
}
