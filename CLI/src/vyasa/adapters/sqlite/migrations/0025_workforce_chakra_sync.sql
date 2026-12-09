-- Opt-in Chakra CLI sync watermarks.
-- Additive on 0024; never populated unless workforce.chakra.push/pull is explicitly invoked.
CREATE TABLE workforce_chakra_sync (
    root TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    record_kind TEXT NOT NULL,
    record_id TEXT NOT NULL,
    remote_hash TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    PRIMARY KEY (root, scope_id, record_kind, record_id)
);
