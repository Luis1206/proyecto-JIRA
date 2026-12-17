package com.fms.portal.identity.domain.model;

import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.domain.DomainException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

public class Member {

    public static final int MIN_PASSWORD_LENGTH = 10;

    private final UUID id;
    private final String username;
    private String displayName;
    private String passwordHash;
    private Role role;
    private AreaCode areaCode;
    private List<AreaCode> areaCodes;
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
        this(id, username, displayName, passwordHash, role, areaCode, List.of(areaCode), mustChangePassword, active, createdAt, updatedAt);
    }

    public Member(
            UUID id,
            String username,
            String displayName,
            String passwordHash,
            Role role,
            AreaCode areaCode,
            List<AreaCode> areaCodes,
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
        List<AreaCode> normalizedAreas = normalizeAreas(areaCode, areaCodes);
        this.areaCode = normalizedAreas.get(0);
        this.areaCodes = normalizedAreas;
        this.mustChangePassword = mustChangePassword;
        this.active = active;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    private static List<AreaCode> normalizeAreas(AreaCode primary, List<AreaCode> areas) {
        LinkedHashSet<AreaCode> set = new LinkedHashSet<>();
        if (areas != null) {
            for (AreaCode a : areas) {
                if (a != null) set.add(a);
            }
        }
        if (set.isEmpty() && primary != null) {
            set.add(primary);
        }
        return new ArrayList<>(set);
    }

    public static Member create(
            String username,
            String displayName,
            String passwordHash,
            Role role,
            AreaCode areaCode,
            boolean mustChangePassword
    ) {
        return create(username, displayName, passwordHash, role, List.of(areaCode), mustChangePassword);
    }

    public static Member create(
            String username,
            String displayName,
            String passwordHash,
            Role role,
            List<AreaCode> areaCodes,
            boolean mustChangePassword
    ) {
        if (areaCodes == null || areaCodes.isEmpty()) {
            throw DomainException.badRequest("AREAS_REQUIRED", "Debes asignar al menos un area al usuario.");
        }
        Instant now = Instant.now();
        return new Member(
                UUID.randomUUID(),
                username,
                displayName,
                passwordHash,
                role,
                areaCodes.get(0),
                areaCodes,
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
        updateProfile(displayName, role, areaCode != null ? List.of(areaCode) : null, active);
    }

    public void updateProfile(String displayName, Role role, List<AreaCode> areaCodes, Boolean active) {
        if (displayName != null && !displayName.isBlank()) {
            this.displayName = displayName.trim();
        }
        if (role != null) {
            this.role = role;
        }
        if (areaCodes != null && !areaCodes.isEmpty()) {
            List<AreaCode> normalized = normalizeAreas(areaCodes.get(0), areaCodes);
            this.areaCode = normalized.get(0);
            this.areaCodes = normalized;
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
    public List<AreaCode> getAreaCodes() { return List.copyOf(areaCodes); }
    public boolean belongsToArea(AreaCode code) { return areaCodes.contains(code); }
    public boolean isMustChangePassword() { return mustChangePassword; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
