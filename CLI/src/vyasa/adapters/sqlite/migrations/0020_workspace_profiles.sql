-- What a workspace is for, what to look at in it and why, and which coding agents it needs. Human-managed and machine-local;
-- the text is given to agents with their rule tasks so they know the context.
CREATE TABLE workspace_profiles (
    root TEXT PRIMARY KEY,
    focus TEXT NOT NULL DEFAULT '',
    look_for TEXT NOT NULL DEFAULT '',
    agents TEXT NOT NULL DEFAULT '[]'
);
