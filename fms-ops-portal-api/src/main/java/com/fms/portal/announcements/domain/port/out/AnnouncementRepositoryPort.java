package com.fms.portal.announcements.domain.port.out;

import com.fms.portal.announcements.domain.model.Announcement;
import com.fms.portal.announcements.domain.model.AnnouncementComment;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface AnnouncementRepositoryPort {

    List<Announcement> findAllOrdered();

    Optional<Announcement> findById(UUID id);

    boolean existsById(UUID id);

    Announcement save(Announcement announcement);

    void deleteById(UUID id);

    void markRead(UUID announcementId, UUID memberId);

    List<UUID> findReadMemberIds(UUID announcementId);

    void toggleReaction(UUID announcementId, UUID memberId, String reactionKey);

    Map<String, List<UUID>> findReactions(UUID announcementId);

    AnnouncementComment saveComment(AnnouncementComment comment);

    List<AnnouncementComment> findComments(UUID announcementId);
}
