package com.fms.portal.identity.domain.port.in;

import java.util.Map;
import java.util.UUID;

public interface MemberDirectoryPort {

    Map<UUID, String> findAllDisplayNames();

    String findDisplayNameById(UUID memberId, String fallback);
}
