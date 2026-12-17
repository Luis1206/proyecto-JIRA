package com.fms.portal.announcements.infrastructure.adapter.out.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface SpringDataAnnouncementRepository extends JpaRepository<AnnouncementJpaEntity, UUID> {
    List<AnnouncementJpaEntity> findAllByOrderByPinnedDescCreatedAtDesc();

    @Query(value = "SELECT member_id FROM announcement_reads WHERE announcement_id = :annId", nativeQuery = true)
    List<UUID> findReadMemberIds(@Param("annId") UUID annId);

    @Modifying
    @Query(value = "INSERT INTO announcement_reads (announcement_id, member_id) VALUES (:annId, :memberId) ON CONFLICT DO NOTHING", nativeQuery = true)
    void markRead(@Param("annId") UUID annId, @Param("memberId") UUID memberId);

    @Query(value = "SELECT reaction_key, member_id FROM announcement_reactions WHERE announcement_id = :annId", nativeQuery = true)
    List<Object[]> findReactions(@Param("annId") UUID annId);

    @Modifying
    @Query(value = "DELETE FROM announcement_reactions WHERE announcement_id = :annId AND member_id = :memberId AND reaction_key = :key", nativeQuery = true)
    int deleteReaction(@Param("annId") UUID annId, @Param("memberId") UUID memberId, @Param("key") String key);

    @Modifying
    @Query(value = "INSERT INTO announcement_reactions (announcement_id, member_id, reaction_key) VALUES (:annId, :memberId, :key) ON CONFLICT DO NOTHING", nativeQuery = true)
    void addReaction(@Param("annId") UUID annId, @Param("memberId") UUID memberId, @Param("key") String key);
}
