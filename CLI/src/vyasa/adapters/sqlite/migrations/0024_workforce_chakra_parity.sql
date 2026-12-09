-- Chakra/Samanvaya/Yojana/Kaala parity: split tokens, model, attempt, sprints, task estimates/priorities.
-- Additive on 0023; existing rows remain valid with defaults/nulls.
ALTER TABLE workforce_runs ADD COLUMN model TEXT;
ALTER TABLE workforce_runs ADD COLUMN tokens_in INTEGER CHECK (tokens_in IS NULL OR tokens_in >= 0);
ALTER TABLE workforce_runs ADD COLUMN tokens_out INTEGER CHECK (tokens_out IS NULL OR tokens_out >= 0);
ALTER TABLE workforce_runs ADD COLUMN attempt INTEGER NOT NULL DEFAULT 1;

CREATE TABLE workforce_sprints (
    sprint_id TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    name TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    goal TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('planned', 'active', 'closed')),
    created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX workforce_one_active_sprint ON workforce_sprints (root, scope_id) WHERE status = 'active';

ALTER TABLE workforce_tasks ADD COLUMN sprint_id TEXT;
ALTER TABLE workforce_tasks ADD COLUMN estimate_h REAL CHECK (estimate_h IS NULL OR (estimate_h >= 0 AND estimate_h <= 1000));
ALTER TABLE workforce_tasks ADD COLUMN priority INTEGER CHECK (priority IS NULL OR (priority >= 1 AND priority <= 5));
