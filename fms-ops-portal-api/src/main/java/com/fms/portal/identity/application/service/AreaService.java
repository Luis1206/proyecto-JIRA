package com.fms.portal.identity.application.service;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.AreaUseCase;
import com.fms.portal.identity.domain.port.out.AreaRepositoryPort;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class AreaService implements AreaUseCase {

    private final AreaRepositoryPort areaRepository;

    public AreaService(AreaRepositoryPort areaRepository) {
        this.areaRepository = areaRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Area> listActiveAreas() {
        return areaRepository.findAllActive();
    }

    @Override
    @Transactional
    public Area createArea(Member actor, AreaCode code, String name) {
        if (actor.getRole() != Role.ADMIN) {
            throw DomainException.forbidden("ADMIN_REQUIRED", "Solo un administrador puede crear nuevas areas.");
        }
        if (areaRepository.existsByCode(code)) {
            throw DomainException.conflict("AREA_EXISTS", "El area ya existe: " + code.value());
        }
        String normalizedName = (name == null || name.isBlank()) ? code.value() : name.trim();
        return areaRepository.save(new Area(code, normalizedName, true, Instant.now()));
    }
}
