CREATE TABLE knowledge_docs (
    id UUID PRIMARY KEY,
    area_code VARCHAR(16) REFERENCES areas(code),
    category VARCHAR(48) NOT NULL
        CHECK (category IN ('ONBOARDING', 'MONITORING', 'APP_MANUAL', 'STANDARDS')),
    title VARCHAR(300) NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    file_type VARCHAR(24) NOT NULL DEFAULT 'PDF',
    file_name VARCHAR(255) NOT NULL DEFAULT 'Documento.pdf',
    current_version VARCHAR(32) NOT NULL DEFAULT 'v1.0',
    essential BOOLEAN NOT NULL DEFAULT FALSE,
    pinned BOOLEAN NOT NULL DEFAULT FALSE,
    sections_json TEXT NOT NULL DEFAULT '[]',
    created_by UUID NOT NULL REFERENCES members(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_knowledge_docs_category ON knowledge_docs(category);
CREATE INDEX idx_knowledge_docs_pinned ON knowledge_docs(pinned);
