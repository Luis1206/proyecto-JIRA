CREATE TABLE announcements (
    id UUID PRIMARY KEY,
    title VARCHAR(300) NOT NULL,
    body TEXT NOT NULL,
    priority VARCHAR(24) NOT NULL DEFAULT 'IMPORTANT'
        CHECK (priority IN ('INFO', 'IMPORTANT', 'CRITICAL')),
    category VARCHAR(32) NOT NULL DEFAULT 'DEPLOYMENT_WINDOW'
        CHECK (category IN ('DEPLOYMENT_WINDOW', 'PROCESS_CHANGE', 'REMINDER', 'CRITICAL')),
    scope VARCHAR(16) NOT NULL DEFAULT 'GLOBAL' CHECK (scope IN ('GLOBAL', 'AREA')),
    target_area_code VARCHAR(16) REFERENCES areas(code),
    reference_text VARCHAR(300),
    pinned BOOLEAN NOT NULL DEFAULT FALSE,
    require_ack BOOLEAN NOT NULL DEFAULT TRUE,
    author_id UUID NOT NULL REFERENCES members(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE announcement_reads (
    announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    read_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (announcement_id, member_id)
);

CREATE TABLE announcement_reactions (
    announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    reaction_key VARCHAR(24) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (announcement_id, member_id, reaction_key)
);

CREATE TABLE announcement_comments (
    id UUID PRIMARY KEY,
    announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES members(id),
    body TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_announcements_pinned ON announcements(pinned, created_at DESC);
CREATE INDEX idx_announcement_comments_ann ON announcement_comments(announcement_id);
