## MODIFIED Requirements

### Requirement: Recognize projects by manifest

The system SHALL treat a directory without a `.git` entry that contains `pyproject.toml`, `requirements.txt`, `setup.py`, `package.json`, `Cargo.toml`, `go.mod`, `project.godot`, `pom.xml`, `build.gradle`, `build.gradle.kts`, `Gemfile`, `composer.json`, `pubspec.yaml`, `Package.swift`, a file ending in `.uproject` or `.sln` (compared without regard to case), or the Unity layout (`Assets` and `ProjectSettings` directories with `ProjectSettings/ProjectVersion.txt`) as an eligible project of kind project, SHALL record the manifests found, and SHALL look for a valid `.git` in its immediate child directories, recording the child's name or none.

#### Scenario: Manifest without Git

- **GIVEN** a directory with `package.json` and no Git
- **WHEN** discovery runs
- **THEN** it is eligible with kind project, the manifest recorded, and no Git location

#### Scenario: Each manifest is recognized

- **GIVEN** directories holding `pyproject.toml`, `requirements.txt`, `setup.py`, `Cargo.toml`, `go.mod`, `Tantra.uproject`, `X.UPROJECT`, `project.godot`, `pom.xml`, `build.gradle`, `build.gradle.kts`, `Gemfile`, `composer.json`, `pubspec.yaml`, `Package.swift`, and `App.sln`
- **WHEN** discovery runs
- **THEN** each is an eligible project

#### Scenario: Godot project

- **GIVEN** a directory with `project.godot` and `player.gd`, no Git
- **WHEN** discovery runs
- **THEN** it is an eligible project of kind project with `project.godot` recorded

#### Scenario: Unity project

- **GIVEN** a directory with `Assets` and `ProjectSettings` folders and `ProjectSettings/ProjectVersion.txt`
- **WHEN** discovery runs
- **THEN** it is an eligible project with `ProjectSettings/ProjectVersion.txt` recorded

#### Scenario: Unity folders alone

- **GIVEN** a directory with `Assets` and `ProjectSettings` folders but no `ProjectVersion.txt`
- **WHEN** discovery runs
- **THEN** it is not a project

#### Scenario: Git in a child folder

- **GIVEN** an Unreal project with a `.uproject` at its root and a valid `.git` inside its `Source` folder
- **WHEN** discovery runs
- **THEN** it is one project, with Git location `Source`

#### Scenario: Broken Git in a child folder

- **GIVEN** a manifest project whose child folder has a `.git` directory without `HEAD`
- **WHEN** discovery runs
- **THEN** the project has no Git location

#### Scenario: Source files and a README alone

- **GIVEN** folders holding only `.py` or `.ts` files, or a README without a docs folder
- **WHEN** discovery runs
- **THEN** none is a project

#### Scenario: Git repository records its manifests

- **GIVEN** a Git repository holding `package.json` and `pyproject.toml`
- **WHEN** discovery runs
- **THEN** it is eligible with kind repository, Git location `.`, and both manifests recorded

#### Scenario: A project is a boundary

- **GIVEN** a Godot project holding a nested folder with its own `package.json`
- **WHEN** discovery runs
- **THEN** only the outer project is listed
