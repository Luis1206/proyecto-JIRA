package com.fms.portal.identity.application.service;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.in.MemberDirectoryPort;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class MemberDirectoryService implements MemberDirectoryPort {

    private final MemberRepositoryPort memberRepository;

    public MemberDirectoryService(MemberRepositoryPort memberRepository) {
        this.memberRepository = memberRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> findAllDisplayNames() {
        Map<UUID, String> map = new HashMap<>();
        for (Member m : memberRepository.findAll()) {
            map.put(m.getId(), m.getDisplayName());
        }
        return map;
    }

    @Override
    @Transactional(readOnly = true)
    public String findDisplayNameById(UUID memberId, String fallback) {
        if (memberId == null) {
            return fallback;
        }
        return memberRepository.findById(memberId)
                .map(Member::getDisplayName)
                .orElse(fallback);
    }
}
