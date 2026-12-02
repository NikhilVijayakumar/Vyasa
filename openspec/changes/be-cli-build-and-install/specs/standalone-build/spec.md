## REMOVED Requirements

### Requirement: Both executables are built into one root
**Reason**: PyInstaller bundles and `vyasa-mcp` are replaced by the CLI product folder (`tech-02-backend-build`).
**Migration**: Use `scripts/build.py`.

### Requirement: A rebuild preserves the data
**Reason**: Restated in `tech-02-backend-build` for the new layout.
**Migration**: None; `data/` is preserved.

### Requirement: The output root comes from the environment
**Reason**: `VYASA_MCP_OUT` is retired.
**Migration**: Set `VYASA_BUILD_PATH` or `VYASA_DEV_PATH`.
