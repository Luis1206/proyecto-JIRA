package com.fms.portal.identity.domain.port.in;

import com.fms.portal.identity.domain.model.Area;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.shared.domain.AreaCode;

import java.util.List;

public interface AreaUseCase {
    List<Area> listActiveAreas();
    Area createArea(Member actor, AreaCode code, String name);
}
