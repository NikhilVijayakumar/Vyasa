-- A fresh table lets the marker list grow (SQLite cannot change a CHECK in place): rows are copied one for one.
CREATE TABLE checkout_markers_new (
    observation_id INTEGER NOT NULL REFERENCES language_observations (observation_id) ON DELETE CASCADE,
    marker TEXT NOT NULL CHECK (marker IN ('readme', 'docs', 'agent_instructions', 'openspec_directory',
                                           'openspec_config', 'openspec_specs', 'openspec_changes', 'tests', 'knowledge')),
    total INTEGER NOT NULL CHECK (total > 0),
    rules TEXT NOT NULL,
    paths TEXT NOT NULL,
    PRIMARY KEY (observation_id, marker)
);
INSERT INTO checkout_markers_new (observation_id, marker, total, rules, paths)
    SELECT observation_id, marker, total, rules, paths FROM checkout_markers;
DROP TABLE checkout_markers;
ALTER TABLE checkout_markers_new RENAME TO checkout_markers;
CREATE INDEX checkout_markers_marker ON checkout_markers (marker);

-- Git activity of the checkout at observation time, read from .git files. A null status means "not assessed" (an observation
-- made before this migration, or a failed one); it never means "none". Times are set only when the status is 'observed'.
ALTER TABLE language_observations ADD COLUMN git_status TEXT CHECK (git_status IS NULL OR git_status IN ('observed', 'none', 'unavailable'));
ALTER TABLE language_observations ADD COLUMN last_commit_at TEXT;
ALTER TABLE language_observations ADD COLUMN last_activity_at TEXT;
