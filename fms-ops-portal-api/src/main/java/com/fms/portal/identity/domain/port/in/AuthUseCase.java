package com.fms.portal.identity.domain.port.in;

import com.fms.portal.identity.domain.model.Member;

import java.util.Optional;

public interface AuthUseCase {

    record LoginResult(Member member, String rawSessionToken) {}

    record BootstrapResult(String username, String temporaryPassword) {}

    LoginResult login(String username, String rawPassword);

    void logout(String rawSessionToken);

    Optional<Member> resolveSession(String rawSessionToken);

    LoginResult changeOwnPassword(Member currentMember, String currentPassword, String newPassword);

    Optional<BootstrapResult> bootstrapAdminIfEmpty();
}
