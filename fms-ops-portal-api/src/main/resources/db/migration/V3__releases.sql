CREATE TABLE csrs (
    id UUID PRIMARY KEY,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code),
    csr_number VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(300) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'READY', 'DEPLOYED')),
    created_by UUID NOT NULL REFERENCES members(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE csr_tickets (
    csr_id UUID NOT NULL REFERENCES csrs(id) ON DELETE CASCADE,
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    PRIMARY KEY (csr_id, ticket_id)
);

CREATE TABLE csr_gitlab_sources (
    id UUID PRIMARY KEY,
    csr_id UUID NOT NULL REFERENCES csrs(id) ON DELETE CASCADE,
    project_code VARCHAR(16) NOT NULL,
    gitlab_url TEXT NOT NULL,
    milestone_id BIGINT,
    issue_iid BIGINT,
    synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE gitlab_credentials (
    id UUID PRIMARY KEY,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code),
    project_code VARCHAR(16) NOT NULL,
    base_url TEXT NOT NULL,
    project_path TEXT NOT NULL,
    encrypted_token TEXT NOT NULL,
    iv VARCHAR(64) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (area_code, project_code)
);

CREATE TABLE work_requests (
    id UUID PRIMARY KEY,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code),
    section VARCHAR(8) NOT NULL CHECK (section IN ('UAT', 'ETC')),
    code VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(300) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED')),
    assignee_id UUID REFERENCES members(id),
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE csr_requests (
    csr_id UUID NOT NULL REFERENCES csrs(id) ON DELETE CASCADE,
    work_request_id UUID NOT NULL REFERENCES work_requests(id) ON DELETE CASCADE,
    PRIMARY KEY (csr_id, work_request_id)
);

CREATE TABLE deployments (
    id UUID PRIMARY KEY,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code),
    version VARCHAR(64) NOT NULL,
    environment VARCHAR(24) NOT NULL CHECK (environment IN ('DEV', 'EDU', 'PROD')),
    description TEXT NOT NULL DEFAULT '',
    owner_id UUID REFERENCES members(id),
    planned_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
        CHECK (status IN ('SCHEDULED', 'IN_VALIDATION', 'COMPLETED')),
    readiness_status VARCHAR(16) NOT NULL DEFAULT 'AMBER'
        CHECK (readiness_status IN ('GREEN', 'AMBER', 'RED')),
    readiness_summary TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE deployment_csrs (
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    csr_id UUID NOT NULL REFERENCES csrs(id) ON DELETE CASCADE,
    PRIMARY KEY (deployment_id, csr_id)
);

CREATE TABLE deployment_checklists (
    id UUID PRIMARY KEY,
    deployment_id UUID NOT NULL REFERENCES deployments(id) ON DELETE CASCADE,
    phase VARCHAR(8) NOT NULL CHECK (phase IN ('PRE', 'POST')),
    label VARCHAR(255) NOT NULL,
    checked BOOLEAN NOT NULL DEFAULT FALSE,
    checked_by UUID REFERENCES members(id),
    checked_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_csrs_area ON csrs(area_code);
CREATE INDEX idx_work_requests_area_section ON work_requests(area_code, section);
CREATE INDEX idx_deployments_area ON deployments(area_code);
