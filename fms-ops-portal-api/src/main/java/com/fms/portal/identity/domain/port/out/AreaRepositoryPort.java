package com.fms.portal.identity.domain.port.out;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.shared.domain.AreaCode;

import java.util.List;
import java.util.Optional;

public interface AreaRepositoryPort {
    List<Area> findAllActive();
    Optional<Area> findByCode(AreaCode code);
    boolean existsByCode(AreaCode code);
    Area save(Area area);
}
