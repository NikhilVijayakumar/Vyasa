-- The newest modification time among the files the scan listed (outside excluded folders), as an ISO UTC time. Null means
-- unknown: an observation made before this migration, a failed one, or a checkout with no readable file.
ALTER TABLE language_observations ADD COLUMN last_change_at TEXT;

-- Human-managed, machine-local settings of a configured workspace root. A root without a row uses the defaults.
CREATE TABLE workspace_settings (
    root TEXT PRIMARY KEY,
    activity_days INTEGER NOT NULL CHECK (activity_days BETWEEN 1 AND 3650)
);
