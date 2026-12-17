package com.fms.portal.knowledge.infrastructure.adapter.out.persistence;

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
@Table(name = "knowledge_docs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class KnowledgeDocJpaEntity {
    @Id
    private UUID id;
    @Column(name = "area_code", length = 16)
    private String areaCode;
    @Column(name = "category", nullable = false, length = 48)
    private String category;
    @Column(name = "title", nullable = false, length = 300)
    private String title;
    @Column(name = "summary", nullable = false)
    private String summary;
    @Column(name = "file_type", nullable = false, length = 24)
    private String fileType;
    @Column(name = "file_name", nullable = false)
    private String fileName;
    @Column(name = "current_version", nullable = false, length = 32)
    private String currentVersion;
    @Column(name = "essential", nullable = false)
    private boolean essential;
    @Column(name = "pinned", nullable = false)
    private boolean pinned;
    @Column(name = "sections_json", nullable = false)
    private String sectionsJson;
    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
