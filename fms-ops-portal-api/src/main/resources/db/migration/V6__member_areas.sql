-- V6: Soporte multi-área para miembros (un usuario puede pertenecer a una, varias o todas las áreas)

CREATE TABLE IF NOT EXISTS member_areas (
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    area_code VARCHAR(16) NOT NULL REFERENCES areas(code) ON DELETE RESTRICT,
    PRIMARY KEY (member_id, area_code)
);

-- Backfill de miembros existentes usando su área principal actual
INSERT INTO member_areas (member_id, area_code)
SELECT id, area_code FROM members
ON CONFLICT DO NOTHING;
