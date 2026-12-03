# Change Proposal: be-project-code-docs-filters

## Why

Some indexed repositories are a git folder with no source code yet; others have code but no documentation. The desktop
application cannot find either: `project.search` has `documentation_only` (no code, but documentation) and markers, but
no plain "has source code" or "has documentation" answer, although the counts are already stored per checkout.

## What Changes

- **project-code-documentation-filters** (new): `project.search` accepts `has_code` and `has_documentation` (booleans).
  `has_code: true` matches a project with an active checkout that has code files, `false` one with none; the same for
  documentation files. Only a complete count answers; a partial, failed or never-counted checkout matches neither value.
- No schema change: the counts (`code_files`, `documentation_files`) are already in `language_observations`.

## 1. Problem and Motivation

### Evidence

- `src/vyasa/application/query.py` (`documentation_only` reads `o.code_files` and `o.documentation_files`).
- `openspec/specs/file-composition/spec.md` (counts classify by extension; complete or partial).

## 2. Desired Outcome

- [ ] A repository folder with no code files can be listed (`has_code: false`).
- [ ] A repository with code and no documentation files can be listed (`has_code: true`, `has_documentation: false`).

## 3. Open Questions

- "Documentation" means documentation files by extension (file-composition), not only a README or docs folder. Planned: as stated, because it is what the index counts; a stricter definition would be a different filter.
