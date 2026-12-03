-- Component manifests of a checkout (UI/package.json, CLI/pyproject.toml): read for technology detection only. The path is
-- the manifest's repository-relative path; its dependencies are not stored, only the status of reading it.
CREATE TABLE checkout_components (
    observation_id INTEGER NOT NULL REFERENCES language_observations (observation_id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    ecosystem TEXT NOT NULL CHECK (ecosystem IN ('python', 'javascript', 'rust', 'go')),
    status TEXT NOT NULL CHECK (status IN ('parsed', 'malformed', 'too_large', 'unreadable')),
    reason TEXT,
    PRIMARY KEY (observation_id, path)
);
