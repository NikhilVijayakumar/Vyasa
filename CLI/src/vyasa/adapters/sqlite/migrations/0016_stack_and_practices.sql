-- How a technology was recognised: by a dependency in a manifest, or by the name of a project file. For a file,
-- the manifests column holds the matched project file path.
ALTER TABLE checkout_technologies ADD COLUMN detected_by TEXT NOT NULL DEFAULT 'dependency' CHECK (detected_by IN ('dependency', 'file'));

-- A fresh table lets the marker list grow again (SQLite cannot change a CHECK in place): rows are copied one for one.
CREATE TABLE checkout_markers_new (
    observation_id INTEGER NOT NULL REFERENCES language_observations (observation_id) ON DELETE CASCADE,
    marker TEXT NOT NULL CHECK (marker IN ('readme', 'docs', 'agent_instructions', 'openspec_directory', 'openspec_config',
                                           'openspec_specs', 'openspec_changes', 'tests', 'knowledge', 'e2e_tests', 'ui_mockups')),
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
