# Interface and Data Contract: be-discovery-project-markers

- **OpenSpec Change ID:** `be-discovery-project-markers`
- **Related:** `proposal.md`, `specs/repository-discovery/spec.md`

## 1. Purpose

Widen which directories discovery lists as projects. No new operation, field or error.

## 2. Interface Surface

The projects returned by scan, `project.search` and `analysis.repos` may now include Godot, Unity, Java, Ruby, PHP, Dart, Swift and .NET projects without Git. Their kind is `project` and their recorded markers are the files found.

## 3. Error Model

Unchanged.

## 4. Trust Boundary

Marker detection uses directory entry names plus one existence check for `ProjectSettings/ProjectVersion.txt`; no file is opened. Discovery stays inside the configured workspace roots.

## 5. Data Model

No migration. Markers are stored as checkout markers (JSON list of names).

## 6. Compatibility

Additive. The next scan indexes newly recognised projects; existing ones are unchanged.

## 7. Open Questions

None.
