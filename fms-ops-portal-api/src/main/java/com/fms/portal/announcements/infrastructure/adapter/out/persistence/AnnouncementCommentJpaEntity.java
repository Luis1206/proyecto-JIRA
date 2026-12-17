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
@Table(name = "announcement_comments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class AnnouncementCommentJpaEntity {
    @Id
    private UUID id;
    @Column(name = "announcement_id", nullable = false)
    private UUID announcementId;
    @Column(name = "author_id", nullable = false)
    private UUID authorId;
    @Column(name = "body", nullable = false)
    private String body;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
