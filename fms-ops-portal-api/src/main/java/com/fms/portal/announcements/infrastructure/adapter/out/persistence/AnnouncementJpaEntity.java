package com.fms.portal.announcements.infrastructure.adapter.out.persistence;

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
@Table(name = "announcements")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class AnnouncementJpaEntity {
    @Id
    private UUID id;
    @Column(name = "title", nullable = false, length = 300)
    private String title;
    @Column(name = "body", nullable = false)
    private String body;
    @Column(name = "priority", nullable = false, length = 24)
    private String priority;
    @Column(name = "category", nullable = false, length = 32)
    private String category;
    @Column(name = "scope", nullable = false, length = 16)
    private String scope;
    @Column(name = "target_area_code", length = 16)
    private String targetAreaCode;
    @Column(name = "reference_text", length = 300)
    private String referenceText;
    @Column(name = "pinned", nullable = false)
    private boolean pinned;
    @Column(name = "require_ack", nullable = false)
    private boolean requireAck;
    @Column(name = "author_id", nullable = false)
    private UUID authorId;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
