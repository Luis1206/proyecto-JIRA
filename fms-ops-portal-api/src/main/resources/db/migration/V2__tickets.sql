CREATE TABLE ticket_imports (
    id UUID PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    encoding VARCHAR(32) NOT NULL,
    imported_by UUID NOT NULL REFERENCES members(id),
    added_count INTEGER NOT NULL DEFAULT 0,
    updated_count INTEGER NOT NULL DEFAULT 0,
    closed_by_absence_count INTEGER NOT NULL DEFAULT 0,
    imported_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tickets (
    id UUID PRIMARY KEY,
    ticket_number VARCHAR(64) NOT NULL UNIQUE,
    subject VARCHAR(300) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    external_status VARCHAR(80) NOT NULL DEFAULT 'Abierto',
    origin VARCHAR(32) NOT NULL DEFAULT 'CSV' CHECK (origin IN ('CSV', 'MANUAL')),
    closed_by_absence BOOLEAN NOT NULL DEFAULT FALSE,
    last_seen_import_id UUID REFERENCES ticket_imports(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ticket_area_assignments (
    id UUID PRIMARY KEY,
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code),
    workflow_state VARCHAR(24) NOT NULL DEFAULT 'TO_DO'
        CHECK (workflow_state IN ('TO_DO', 'IN_ANALYSIS', 'IN_PROGRESS', 'IN_QA', 'BLOCKED', 'RESOLVED')),
    priority VARCHAR(16) NOT NULL DEFAULT 'MEDIUM'
        CHECK (priority IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    assignee_id UUID REFERENCES members(id),
    blocked_reason TEXT,
    due_date DATE,
    tags_json TEXT NOT NULL DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ticket_id, area_code)
);

CREATE TABLE ticket_subtasks (
    id UUID PRIMARY KEY,
    assignment_id UUID NOT NULL REFERENCES ticket_area_assignments(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ticket_comments (
    id UUID PRIMARY KEY,
    assignment_id UUID NOT NULL REFERENCES ticket_area_assignments(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES members(id),
    body TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ticket_audit_logs (
    id UUID PRIMARY KEY,
    assignment_id UUID NOT NULL REFERENCES ticket_area_assignments(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES members(id),
    action VARCHAR(48) NOT NULL,
    from_value TEXT,
    to_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ticket_assignments_area_state ON ticket_area_assignments(area_code, workflow_state);
CREATE INDEX idx_ticket_assignments_assignee ON ticket_area_assignments(assignee_id);
CREATE INDEX idx_ticket_subtasks_assignment ON ticket_subtasks(assignment_id);
CREATE INDEX idx_ticket_comments_assignment ON ticket_comments(assignment_id);
CREATE INDEX idx_ticket_audit_assignment ON ticket_audit_logs(assignment_id);
