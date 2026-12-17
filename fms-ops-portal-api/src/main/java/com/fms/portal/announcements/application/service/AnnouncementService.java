package com.fms.portal.announcements.application.service;

import com.fms.portal.announcements.infrastructure.adapter.out.persistence.*;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.out.MemberRepositoryPort;
import com.fms.portal.shared.domain.DomainException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class AnnouncementService {

    public record CommentView(UUID id, UUID authorId, String authorName, boolean authorIsLeader, String body, Instant createdAt) {}

    public record AnnouncementView(
            UUID id,
            String title,
            String body,
            String priority,
            String category,
            String scope,
            String targetAreaCode,
            String referenceText,
            boolean pinned,
            boolean requireAck,
            String authorName,
            List<UUID> readByMemberIds,
            int totalActiveMembers,
            Map<String, List<UUID>> reactions,
            List<CommentView> comments,
            Instant createdAt
    ) {}

    private final SpringDataAnnouncementRepository repository;
    private final SpringDataAnnouncementCommentRepository commentRepository;
    private final MemberRepositoryPort memberRepository;

    public AnnouncementService(
            SpringDataAnnouncementRepository repository,
            SpringDataAnnouncementCommentRepository commentRepository,
            MemberRepositoryPort memberRepository
    ) {
        this.repository = repository;
        this.commentRepository = commentRepository;
        this.memberRepository = memberRepository;
    }

    @Transactional(readOnly = true)
    public List<AnnouncementView> listAll() {
        List<Member> members = memberRepository.findAll();
        Map<UUID, Member> byId = new HashMap<>();
        int activeCount = 0;
        for (Member m : members) {
            byId.put(m.getId(), m);
            if (m.isActive()) activeCount++;
        }
        int totalActive = Math.max(activeCount, 1);
        return repository.findAllByOrderByPinnedDescCreatedAtDesc().stream()
                .map(a -> toView(a, byId, totalActive))
                .toList();
    }

    @Transactional
    public AnnouncementView create(
            Member actor,
            String title,
            String body,
            String priority,
            String category,
            String scope,
            String referenceText,
            boolean pinned,
            boolean requireAck
    ) {
        requireLeader(actor);
        String normalizedScope = "AREA".equalsIgnoreCase(scope) ? "AREA" : "GLOBAL";
        String targetArea = "AREA".equals(normalizedScope) ? actor.getAreaCode().value() : null;
        Instant now = Instant.now();

        AnnouncementJpaEntity saved = repository.save(new AnnouncementJpaEntity(
                UUID.randomUUID(),
                title.trim(),
                body.trim(),
                (priority == null || priority.isBlank()) ? "IMPORTANT" : priority.trim().toUpperCase(),
                (category == null || category.isBlank()) ? "DEPLOYMENT_WINDOW" : category.trim().toUpperCase(),
                normalizedScope,
                targetArea,
                referenceText == null ? null : referenceText.trim(),
                pinned,
                requireAck,
                actor.getId(),
                now,
                now
        ));
        repository.markRead(saved.getId(), actor.getId());
        return listAll().stream().filter(a -> a.id().equals(saved.getId())).findFirst().orElseThrow();
    }

    @Transactional
    public void togglePin(Member actor, UUID id) {
        requireLeader(actor);
        AnnouncementJpaEntity entity = repository.findById(id)
                .orElseThrow(() -> DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado."));
        entity.setPinned(!entity.isPinned());
        entity.setUpdatedAt(Instant.now());
        repository.save(entity);
    }

    @Transactional
    public void delete(Member actor, UUID id) {
        requireLeader(actor);
        repository.deleteById(id);
    }

    @Transactional
    public void confirmRead(Member actor, UUID id) {
        if (!repository.existsById(id)) {
            throw DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado.");
        }
        repository.markRead(id, actor.getId());
    }

    @Transactional
    public void toggleReaction(Member actor, UUID id, String reactionKey) {
        if (!repository.existsById(id)) {
            throw DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado.");
        }
        int deleted = repository.deleteReaction(id, actor.getId(), reactionKey.trim().toLowerCase());
        if (deleted == 0) {
            repository.addReaction(id, actor.getId(), reactionKey.trim().toLowerCase());
        }
    }

    @Transactional
    public CommentView addComment(Member actor, UUID id, String body) {
        if (!repository.existsById(id)) {
            throw DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado.");
        }
        AnnouncementCommentJpaEntity saved = commentRepository.save(new AnnouncementCommentJpaEntity(
                UUID.randomUUID(), id, actor.getId(), body.trim(), Instant.now()
        ));
        return new CommentView(saved.getId(), actor.getId(), actor.getDisplayName(), actor.getRole() == Role.LEADER, saved.getBody(), saved.getCreatedAt());
    }

    private void requireLeader(Member actor) {
        if (actor.getRole() != Role.LEADER) {
            throw DomainException.forbidden("LEADER_ONLY", "Unicamente el rol LEADER puede publicar, fijar o eliminar anuncios.");
        }
    }

    private AnnouncementView toView(AnnouncementJpaEntity a, Map<UUID, Member> byId, int totalActive) {
        Member author = byId.get(a.getAuthorId());
        Map<String, List<UUID>> reactions = new LinkedHashMap<>();
        reactions.put("understood", new ArrayList<>());
        reactions.put("reviewing", new ArrayList<>());
        reactions.put("ready", new ArrayList<>());
        reactions.put("thanks", new ArrayList<>());
        for (Object[] row : repository.findReactions(a.getId())) {
            String key = String.valueOf(row[0]);
            UUID memberId = (UUID) row[1];
            reactions.computeIfAbsent(key, k -> new ArrayList<>()).add(memberId);
        }

        List<CommentView> comments = commentRepository.findByAnnouncementIdOrderByCreatedAtAsc(a.getId()).stream()
                .map(c -> {
                    Member cm = byId.get(c.getAuthorId());
                    return new CommentView(
                            c.getId(), c.getAuthorId(),
                            cm != null ? cm.getDisplayName() : "Miembro",
                            cm != null && cm.getRole() == Role.LEADER,
                            c.getBody(), c.getCreatedAt()
                    );
                })
                .toList();

        return new AnnouncementView(
                a.getId(), a.getTitle(), a.getBody(), a.getPriority(), a.getCategory(),
                a.getScope(), a.getTargetAreaCode(), a.getReferenceText(), a.isPinned(), a.isRequireAck(),
                author != null ? author.getDisplayName() : "Lider",
                repository.findReadMemberIds(a.getId()), totalActive, reactions, comments, a.getCreatedAt()
        );
    }
}
