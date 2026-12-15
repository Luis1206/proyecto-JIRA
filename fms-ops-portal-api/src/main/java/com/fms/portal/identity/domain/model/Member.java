package com.fms.portal.identity.domain.model;

import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;

import java.time.Instant;
import java.util.UUID;

public class Member {

    public static final int MIN_PASSWORD_LENGTH = 10;

    private final UUID id;
    private final String username;
    private String displayName;
    private String passwordHash;
    private Role role;
    private AreaCode areaCode;
    private boolean mustChangePassword;
    private boolean active;
    private final Instant createdAt;
    private Instant updatedAt;

    public Member(
            UUID id,
            String username,
            String displayName,
            String passwordHash,
            Role role,
            AreaCode areaCode,
            boolean mustChangePassword,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = id;
        this.username = normalizeUsername(username);
        this.displayName = displayName.trim();
        this.passwordHash = passwordHash;
        this.role = role;
        this.areaCode = areaCode;
        this.mustChangePassword = mustChangePassword;
        this.active = active;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public static Member create(
            String username,
            String displayName,
            String passwordHash,
            Role role,
            AreaCode areaCode,
            boolean mustChangePassword
    ) {
        Instant now = Instant.now();
        return new Member(
                UUID.randomUUID(),
                username,
                displayName,
                passwordHash,
                role,
                areaCode,
                mustChangePassword,
                true,
                now,
                now
        );
    }

    public static String normalizeUsername(String username) {
        if (username == null || username.isBlank()) {
            throw DomainException.badRequest("INVALID_USERNAME", "El nombre de usuario es obligatorio.");
        }
        return username.trim().toLowerCase();
    }

    public static void validateRawPassword(String rawPassword) {
        if (rawPassword == null || rawPassword.length() < MIN_PASSWORD_LENGTH) {
            throw DomainException.badRequest(
                    "WEAK_PASSWORD",
                    "La contrasena debe tener al menos " + MIN_PASSWORD_LENGTH + " caracteres."
            );
        }
    }

    public void changePassword(String newPasswordHash) {
        this.passwordHash = newPasswordHash;
        this.mustChangePassword = false;
        this.updatedAt = Instant.now();
    }

    public void updateProfile(String displayName, Role role, AreaCode areaCode, Boolean active) {
        if (displayName != null && !displayName.isBlank()) {
            this.displayName = displayName.trim();
        }
        if (role != null) {
            this.role = role;
        }
        if (areaCode != null) {
            this.areaCode = areaCode;
        }
        if (active != null) {
            this.active = active;
        }
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getUsername() { return username; }
    public String getDisplayName() { return displayName; }
    public String getPasswordHash() { return passwordHash; }
    public Role getRole() { return role; }
    public AreaCode getAreaCode() { return areaCode; }
    public boolean isMustChangePassword() { return mustChangePassword; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
