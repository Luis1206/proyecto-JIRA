package com.fms.portal.announcements.infrastructure.adapter.out.persistence;

import com.fms.portal.announcements.domain.model.Announcement;
import com.fms.portal.announcements.domain.model.AnnouncementComment;
import com.fms.portal.announcements.domain.port.out.AnnouncementRepositoryPort;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class AnnouncementPersistenceAdapter implements AnnouncementRepositoryPort {

    private final SpringDataAnnouncementRepository repository;
    private final SpringDataAnnouncementCommentRepository commentRepository;

    public AnnouncementPersistenceAdapter(
            SpringDataAnnouncementRepository repository,
            SpringDataAnnouncementCommentRepository commentRepository
    ) {
        this.repository = repository;
        this.commentRepository = commentRepository;
    }

    @Override
    public List<Announcement> findAllOrdered() {
        return repository.findAllByOrderByPinnedDescCreatedAtDesc().stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<Announcement> findById(UUID id) {
        return repository.findById(id).map(this::toDomain);
    }

    @Override
    public boolean existsById(UUID id) {
        return repository.existsById(id);
    }

    @Override
    public Announcement save(Announcement a) {
        AnnouncementJpaEntity entity = new AnnouncementJpaEntity(
                a.getId(), a.getTitle(), a.getBody(), a.getPriority(), a.getCategory(),
                a.getScope(), a.getTargetAreaCode(), a.getReferenceText(),
                a.isPinned(), a.isRequireAck(), a.getAuthorId(), a.getCreatedAt(), a.getUpdatedAt()
        );
        return toDomain(repository.save(entity));
    }

    @Override
    public void deleteById(UUID id) {
        repository.deleteById(id);
    }

    @Override
    public void markRead(UUID announcementId, UUID memberId) {
        repository.markRead(announcementId, memberId);
    }

    @Override
    public List<UUID> findReadMemberIds(UUID announcementId) {
        return repository.findReadMemberIds(announcementId);
    }

    @Override
    public void toggleReaction(UUID announcementId, UUID memberId, String reactionKey) {
        String normalized = reactionKey.trim().toLowerCase();
        int deleted = repository.deleteReaction(announcementId, memberId, normalized);
        if (deleted == 0) {
            repository.addReaction(announcementId, memberId, normalized);
        }
    }

    @Override
    public Map<String, List<UUID>> findReactions(UUID announcementId) {
        Map<String, List<UUID>> reactions = new LinkedHashMap<>();
        reactions.put("understood", new ArrayList<>());
        reactions.put("reviewing", new ArrayList<>());
        reactions.put("ready", new ArrayList<>());
        reactions.put("thanks", new ArrayList<>());
        for (Object[] row : repository.findReactions(announcementId)) {
            String key = String.valueOf(row[0]);
            UUID memberId = (UUID) row[1];
            reactions.computeIfAbsent(key, k -> new ArrayList<>()).add(memberId);
        }
        return reactions;
    }

    @Override
    public AnnouncementComment saveComment(AnnouncementComment comment) {
        AnnouncementCommentJpaEntity saved = commentRepository.save(new AnnouncementCommentJpaEntity(
                comment.id(), comment.announcementId(), comment.authorId(), comment.body(), comment.createdAt()
        ));
        return new AnnouncementComment(
                saved.getId(), saved.getAnnouncementId(), saved.getAuthorId(), saved.getBody(), saved.getCreatedAt()
        );
    }

    @Override
    public List<AnnouncementComment> findComments(UUID announcementId) {
        return commentRepository.findByAnnouncementIdOrderByCreatedAtAsc(announcementId).stream()
                .map(c -> new AnnouncementComment(
                        c.getId(), c.getAnnouncementId(), c.getAuthorId(), c.getBody(), c.getCreatedAt()
                ))
                .toList();
    }

    private Announcement toDomain(AnnouncementJpaEntity e) {
        return new Announcement(
                e.getId(), e.getTitle(), e.getBody(), e.getPriority(), e.getCategory(),
                e.getScope(), e.getTargetAreaCode(), e.getReferenceText(),
                e.isPinned(), e.isRequireAck(), e.getAuthorId(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
