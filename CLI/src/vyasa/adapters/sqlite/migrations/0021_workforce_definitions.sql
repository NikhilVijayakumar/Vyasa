-- Local workforce definitions: stable identifiers and workflow approvals.
-- Definitions themselves live as OKF files under <data>/workforce/; these tables hold only
-- machine-local state. Additive: no existing table or column changes.
CREATE TABLE workforce_identifiers (
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL CHECK (kind IN ('scope', 'team', 'role', 'task', 'workflow', 'employee')),
    slug TEXT NOT NULL,
    sequence INTEGER NOT NULL,
    identifier TEXT NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('active', 'retired')),
    created_at TEXT NOT NULL,
    PRIMARY KEY (root, identifier),
    UNIQUE (root, scope_id, kind, slug, sequence)
);

CREATE TABLE workforce_workflow_approvals (
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    workflow_id TEXT NOT NULL,
    version_hash TEXT NOT NULL,
    approved_at TEXT NOT NULL,
    PRIMARY KEY (root, scope_id, workflow_id)
);
