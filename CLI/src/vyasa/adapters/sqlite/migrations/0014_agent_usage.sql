-- Token usage read from local coding-agent logs. Machine-local: never part of a profile, report or synchronized data.
-- One row per source file, session, day, model and session folder.
CREATE TABLE usage_facts (
    agent TEXT NOT NULL CHECK (agent IN ('claude', 'codex', 'opencode')),
    source TEXT NOT NULL,
    session_id TEXT NOT NULL,
    day TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT '',
    folder_key TEXT NOT NULL DEFAULT '',
    project_id TEXT REFERENCES projects (project_id) ON DELETE SET NULL,
    root TEXT,
    input_tokens INTEGER NOT NULL CHECK (input_tokens >= 0),
    output_tokens INTEGER NOT NULL CHECK (output_tokens >= 0),
    cache_read_tokens INTEGER NOT NULL CHECK (cache_read_tokens >= 0),
    cache_write_tokens INTEGER NOT NULL CHECK (cache_write_tokens >= 0),
    reasoning_tokens INTEGER NOT NULL CHECK (reasoning_tokens >= 0),
    calls INTEGER NOT NULL CHECK (calls >= 0),
    reported_cost REAL CHECK (reported_cost IS NULL OR reported_cost >= 0),
    last_ts TEXT NOT NULL,
    PRIMARY KEY (agent, source, session_id, day, model, folder_key)
);
CREATE INDEX usage_facts_project ON usage_facts (project_id);
CREATE INDEX usage_facts_day ON usage_facts (day);

-- Per source file: what was read, so unchanged files are skipped.
CREATE TABLE usage_sources (
    agent TEXT NOT NULL,
    source TEXT NOT NULL,
    size INTEGER NOT NULL,
    mtime_ns INTEGER NOT NULL,
    read_at TEXT NOT NULL,
    records_read INTEGER NOT NULL,
    records_skipped INTEGER NOT NULL,
    PRIMARY KEY (agent, source)
);

-- A model call an agent logged in more than one file (resumed sessions) is counted once: the first source keeps it.
CREATE TABLE usage_calls (
    agent TEXT NOT NULL,
    call_key TEXT NOT NULL,
    source TEXT NOT NULL,
    PRIMARY KEY (agent, call_key)
);

CREATE TABLE usage_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    refreshed_at TEXT NOT NULL
);
