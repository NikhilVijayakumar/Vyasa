# Design: be-workforce-chakra-bundle

## Architecture
- `domain/workforce_bundle.py`: pure mapping functions between Vyasa records and `chakra-bundle/1` schema, plus validation of incoming bundles.
- `application/workforce_bundle.py`:
  - `export_bundle(environ, root, connection, scope_id)`: read-only assembly of definitions, employees, skills, projects, sprints, tasks, and submitted runs (`duration_s`, `hours`).
  - `import_bundle(environ, root, connection, bundle)`: additive import with per-item validation and `quarantine[]` collection for conflicts or broken references.
- `operations.py`, `app.py`, `workforce_command.py`: register `workforce_chakra_bundle: 1` and `vyasa workforce bundle export|import`.
