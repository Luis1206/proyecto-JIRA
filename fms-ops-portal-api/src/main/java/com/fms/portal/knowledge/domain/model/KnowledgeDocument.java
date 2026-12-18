package com.fms.portal.knowledge.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class KnowledgeDocument {

    private final UUID id;
    private String areaCode;
    private String category;
    private String title;
    private String summary;
    private final String fileType;
    private final String fileName;
    private String currentVersion;
    private boolean essential;
    private boolean pinned;
    private List<String> sections;
    private final UUID createdBy;
    private final Instant createdAt;
    private Instant updatedAt;

    public KnowledgeDocument(
            UUID id,
            String areaCode,
            String category,
            String title,
            String summary,
            String fileType,
            String fileName,
            String currentVersion,
            boolean essential,
            boolean pinned,
            List<String> sections,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = id;
        this.areaCode = areaCode;
        this.category = category;
        this.title = title;
        this.summary = summary;
        this.fileType = fileType;
        this.fileName = fileName;
        this.currentVersion = currentVersion;
        this.essential = essential;
        this.pinned = pinned;
        this.sections = sections == null ? List.of() : List.copyOf(sections);
        this.createdBy = createdBy;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public static KnowledgeDocument create(
            String areaCode,
            String category,
            String title,
            String summary,
            String fileType,
            String fileName,
            String version,
            boolean essential,
            boolean pinned,
            List<String> sections,
            UUID createdBy
    ) {
        Instant now = Instant.now();
        return new KnowledgeDocument(
                UUID.randomUUID(),
                normalizeArea(areaCode),
                category.trim().toUpperCase(),
                title.trim(),
                summary == null ? "" : summary.trim(),
                (fileType == null || fileType.isBlank()) ? "PDF" : fileType.trim(),
                (fileName == null || fileName.isBlank()) ? "Documento_FMS.pdf" : fileName.trim(),
                (version == null || version.isBlank()) ? "v1.0" : version.trim(),
                essential,
                pinned,
                sections,
                createdBy,
                now,
                now
        );
    }

    public void togglePin() {
        this.pinned = !this.pinned;
        this.updatedAt = Instant.now();
    }

    public void update(
            String areaCode,
            String category,
            String title,
            String summary,
            String version,
            boolean essential,
            boolean pinned,
            List<String> sections
    ) {
        this.areaCode = normalizeArea(areaCode);
        if (category != null && !category.isBlank()) this.category = category.trim().toUpperCase();
        if (title != null && !title.isBlank()) this.title = title.trim();
        if (summary != null) this.summary = summary.trim();
        if (version != null && !version.isBlank()) this.currentVersion = version.trim();
        this.essential = essential;
        this.pinned = pinned;
        if (sections != null && !sections.isEmpty()) this.sections = List.copyOf(sections);
        this.updatedAt = Instant.now();
    }

    private static String normalizeArea(String areaCode) {
        if (areaCode == null || areaCode.isBlank() || "GENERAL".equalsIgnoreCase(areaCode)) {
            return null;
        }
        return areaCode.trim().toUpperCase();
    }

    public UUID getId() { return id; }
    public String getAreaCode() { return areaCode; }
    public String getCategory() { return category; }
    public String getTitle() { return title; }
    public String getSummary() { return summary; }
    public String getFileType() { return fileType; }
    public String getFileName() { return fileName; }
    public String getCurrentVersion() { return currentVersion; }
    public boolean isEssential() { return essential; }
    public boolean isPinned() { return pinned; }
    public List<String> getSections() { return sections; }
    public UUID getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
