# Change Proposal: be-discovery-project-markers

- **Change ID:** `be-discovery-project-markers` — branch `feature/stack-and-practice-detection` (roadmap phase P1)

## Why

Discovery already treats a folder as a project when it has `.git` or a recognised manifest (`pyproject.toml`, `requirements.txt`, `setup.py`, `package.json`, `Cargo.toml`, `go.mod`, `*.uproject`). Godot and Unity projects, the common Java, Ruby, PHP, Dart, Swift and .NET projects, are missed unless they also have Git, so they never reach the dashboard. The stack detection that now recognises Godot and Unity cannot see a project that discovery never lists.

## What Changes

- **repository-discovery** (modified): more project markers. Files: `project.godot`, `pom.xml`, `build.gradle`, `build.gradle.kts`, `Gemfile`, `composer.json`, `pubspec.yaml`, `Package.swift`. Suffix: `.sln`. A Unity project is a directory holding `Assets` and `ProjectSettings` with `ProjectSettings/ProjectVersion.txt`.
- No schema change (the markers are stored as checkout markers already).
- Excluded: build-system files that also appear inside vendored code (`CMakeLists.txt`, `Makefile`, `*.csproj`), and any change to how repositories with `.git` are found.

## Knowledge References

- `knowledge/concepts/deterministic-extraction.md`, `untrusted-content.md`

## Risks

- A marker inside a folder that is not a project in the owner's eyes (a sample app in a non-project folder) becomes a project: the same risk the existing markers carry; a recognised project is a boundary, so nested ones are not listed separately.
- Existing indexes gain new projects on the next scan.

## Open Questions

None blocking.
