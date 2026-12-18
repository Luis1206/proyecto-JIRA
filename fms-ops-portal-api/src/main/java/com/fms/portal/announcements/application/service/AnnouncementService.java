package com.fms.portal.announcements.application.service;

import com.fms.portal.announcements.domain.model.Announcement;
import com.fms.portal.announcements.domain.model.AnnouncementComment;
import com.fms.portal.announcements.domain.port.out.AnnouncementRepositoryPort;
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

    private final AnnouncementRepositoryPort repository;
    private final MemberRepositoryPort memberRepository;

    public AnnouncementService(
            AnnouncementRepositoryPort repository,
            MemberRepositoryPort memberRepository
    ) {
        this.repository = repository;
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
        return repository.findAllOrdered().stream()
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
        Announcement announcement = Announcement.create(
                actor, title, body, priority, category, scope, referenceText, pinned, requireAck
        );
        Announcement saved = repository.save(announcement);
        repository.markRead(saved.getId(), actor.getId());
        return listAll().stream().filter(a -> a.id().equals(saved.getId())).findFirst().orElseThrow();
    }

    @Transactional
    public void togglePin(Member actor, UUID id) {
        Announcement.requireLeader(actor);
        Announcement announcement = repository.findById(id)
                .orElseThrow(() -> DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado."));
        announcement.togglePin(actor);
        repository.save(announcement);
    }

    @Transactional
    public void delete(Member actor, UUID id) {
        Announcement.requireLeader(actor);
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
        repository.toggleReaction(id, actor.getId(), reactionKey);
    }

    @Transactional
    public CommentView addComment(Member actor, UUID id, String body) {
        if (!repository.existsById(id)) {
            throw DomainException.notFound("ANNOUNCEMENT_NOT_FOUND", "Anuncio no encontrado.");
        }
        AnnouncementComment saved = repository.saveComment(AnnouncementComment.create(id, actor.getId(), body));
        return new CommentView(
                saved.id(), actor.getId(), actor.getDisplayName(),
                actor.getRole() == Role.LEADER, saved.body(), saved.createdAt()
        );
    }

    private AnnouncementView toView(Announcement a, Map<UUID, Member> byId, int totalActive) {
        Member author = byId.get(a.getAuthorId());
        Map<String, List<UUID>> reactions = repository.findReactions(a.getId());

        List<CommentView> comments = repository.findComments(a.getId()).stream()
                .map(c -> {
                    Member cm = byId.get(c.authorId());
                    return new CommentView(
                            c.id(), c.authorId(),
                            cm != null ? cm.getDisplayName() : "Miembro",
                            cm != null && cm.getRole() == Role.LEADER,
                            c.body(), c.createdAt()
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
