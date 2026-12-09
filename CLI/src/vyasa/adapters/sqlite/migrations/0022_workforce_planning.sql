-- Local workforce planning: plans, started projects, and tasks.
-- Additive on 0021; no existing table or column changes.
CREATE TABLE workforce_plans (
    plan_id TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    workflow_id TEXT NOT NULL,
    workflow_hash TEXT NOT NULL,
    request_key TEXT NOT NULL,
    payload TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE workforce_projects (
    project_id TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    workflow_id TEXT NOT NULL,
    workflow_hash TEXT NOT NULL,
    request_key TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('started')),
    created_at TEXT NOT NULL,
    UNIQUE (root, request_key)
);

CREATE TABLE workforce_tasks (
    task_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES workforce_projects(project_id),
    root TEXT NOT NULL,
    step_key TEXT NOT NULL,
    task_template_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    assignee_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'done', 'blocked')),
    depends_on TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    UNIQUE (project_id, step_key)
);
