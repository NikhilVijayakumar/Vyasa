# Design: be-discovery-project-markers

## Approach

`domain/discovery.py`: add the file names to `DISCOVERY_MARKERS` and `.sln` to `DISCOVERY_MARKER_SUFFIXES`. `adapters/filesystem/repository_walk.py`: `_markers` stays name-based; a new `_unity(dirpath, dirnames)` returns `ProjectSettings/ProjectVersion.txt` when `Assets` and `ProjectSettings` (case-insensitive) are both in the walked directory names and the version file exists (one `os.path.isfile`), merged into the markers tuple. Everything else (boundary, child Git lookup, profile and report reading) is unchanged.

## Decisions

- Only unambiguous project files: `CMakeLists.txt`, `Makefile` and `*.csproj` also occur inside vendored code and sub-projects.
- Unity needs the pair of folders and the version file so a folder named `Assets` is not enough.

## Security and performance

Names only plus one `stat`; bounded by the existing walk.

## Verification

pytest: each new marker and suffix, Godot, Unity (complete and folders alone), boundary behaviour, existing discovery tests unchanged, and a scan of a temporary workspace showing the projects and their stack.
