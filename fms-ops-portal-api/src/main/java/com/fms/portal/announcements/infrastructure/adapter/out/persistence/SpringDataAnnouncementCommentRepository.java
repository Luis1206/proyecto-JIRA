package com.fms.portal.announcements.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SpringDataAnnouncementCommentRepository extends JpaRepository<AnnouncementCommentJpaEntity, UUID> {
    List<AnnouncementCommentJpaEntity> findByAnnouncementIdOrderByCreatedAtAsc(UUID announcementId);
}
