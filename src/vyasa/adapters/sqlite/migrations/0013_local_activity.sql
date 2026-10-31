ALTER TABLE projects ADD COLUMN activity TEXT CHECK (activity IN ('active', 'inactive'));
