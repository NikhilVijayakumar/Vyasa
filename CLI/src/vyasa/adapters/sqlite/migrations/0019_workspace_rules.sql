-- Workspace rules judged by coding agents. Rule definitions are files in the data folder; here live the approvals (bound to the
-- hash of the exact rule text), the confirmed plans, the runs and the agent-made results. All machine-local.
CREATE TABLE rule_approvals (
    root TEXT NOT NULL,
    rule_id TEXT NOT NULL,
    rule_hash TEXT NOT NULL,
    approved_at TEXT NOT NULL,
    PRIMARY KEY (root, rule_id)
);

CREATE TABLE rule_plans (
    plan_id TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    agent TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE rule_runs (
    run_id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('evaluate', 'author')),
    root TEXT NOT NULL,
    rule_id TEXT,
    rule_hash TEXT,
    project_id TEXT,
    agent TEXT NOT NULL,
    description TEXT,
    state TEXT NOT NULL CHECK (state IN ('queued', 'running', 'submitted', 'cancelled')),
    created_at TEXT NOT NULL,
    started_at TEXT,
    submitted_at TEXT
);
CREATE INDEX rule_runs_by_root ON rule_runs (root, state);
CREATE INDEX rule_runs_by_rule ON rule_runs (root, rule_id, project_id);

CREATE TABLE rule_results (
    run_id TEXT PRIMARY KEY REFERENCES rule_runs (run_id) ON DELETE CASCADE,
    verdict TEXT NOT NULL CHECK (verdict IN ('pass', 'fail', 'unknown', 'skipped')),
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    findings TEXT NOT NULL
);
