package com.fms.portal.identity.infrastructure.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "member_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class MemberSessionJpaEntity {

    @Id
    @Column(name = "token_hash", length = 128, nullable = false)
    private String tokenHash;

    @Column(name = "member_id", nullable = false)
    private UUID memberId;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
