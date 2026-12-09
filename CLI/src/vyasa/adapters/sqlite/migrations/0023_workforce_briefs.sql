-- Local workforce briefs and runs: run lifecycle, brief hashes, and untrusted agent outcomes.
-- Additive on 0022; no existing table or column changes.
CREATE TABLE workforce_runs (
    run_id TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    project_id TEXT NOT NULL REFERENCES workforce_projects(project_id),
    task_id TEXT NOT NULL REFERENCES workforce_tasks(task_id),
    employee_id TEXT NOT NULL,
    harness TEXT NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('running', 'submitted', 'cancelled')),
    brief_hash TEXT NOT NULL,
    brief_cut TEXT NOT NULL DEFAULT '[]',
    openspec_change TEXT,
    started_at TEXT NOT NULL,
    submitted_at TEXT,
    elapsed_ms INTEGER CHECK (elapsed_ms IS NULL OR (elapsed_ms >= 0 AND elapsed_ms <= 2592000000)),
    tokens INTEGER CHECK (tokens IS NULL OR (tokens >= 0 AND tokens <= 1000000000)),
    outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed', 'failed', 'blocked', 'unknown')),
    evidence TEXT NOT NULL DEFAULT '[]',
    output TEXT,
    output_sha256 TEXT,
    output_source TEXT NOT NULL DEFAULT 'agent' CHECK (output_source = 'agent'),
    output_trusted INTEGER NOT NULL DEFAULT 0 CHECK (output_trusted = 0),
    CHECK ((state = 'submitted') = (submitted_at IS NOT NULL)),
    CHECK ((state = 'submitted') = (outcome IS NOT NULL)),
    CHECK ((state = 'submitted') = (output IS NOT NULL)),
    CHECK ((state = 'submitted') = (output_sha256 IS NOT NULL))
);

CREATE UNIQUE INDEX workforce_one_running_run ON workforce_runs (task_id) WHERE state = 'running';
CREATE INDEX workforce_runs_by_root ON workforce_runs (root, state);
CREATE INDEX workforce_runs_by_task ON workforce_runs (task_id, submitted_at);
