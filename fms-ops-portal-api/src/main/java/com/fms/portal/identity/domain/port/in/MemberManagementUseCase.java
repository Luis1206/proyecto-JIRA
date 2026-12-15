package com.fms.portal.identity.domain.port.in;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.shared.domain.AreaCode;

import java.util.List;
import java.util.UUID;

public interface MemberManagementUseCase {

    record CreateMemberCommand(
            String username,
            String displayName,
            String rawPassword,
            Role role,
            AreaCode areaCode
    ) {}

    record UpdateMemberCommand(
            String displayName,
            Role role,
            AreaCode areaCode,
            Boolean active
    ) {}

    List<Member> listMembers(Member actor);

    Member createMember(Member actor, CreateMemberCommand command);

    Member updateMember(Member actor, UUID targetId, UpdateMemberCommand command);

    void resetMemberPassword(Member actor, UUID targetId, String newRawPassword);
}
