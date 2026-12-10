"""Build (or update) Vyasa: the CLI product folder, and later the desktop UI.

    python scripts/build.py [--target PATH] [--only cli|ui|all] [--skip-deps] [--dev]

Everything goes into ONE product folder, <target>/Vyasa/, and the CLI build is <target>/Vyasa/Vyasa-CLI/:

    vyasa-cli.cmd   (vyasa-cli on Linux/macOS)   run this:  vyasa-cli version | serve --persistent | scan | query ...
    app/        the vyasa package and build.json                (replaced on every build)
    runtime/    its own Python environment with nikhi-adhara-sutra   (made once, refreshed when the requirement changes)
    config/     .env                                            (yours: created once, never overwritten)
    data/       config.toml, the index                          (yours: never touched by a build; VYASA_HOME overrides it)

The target is --target, then VYASA_BUILD_PATH (VYASA_DEV_PATH with --dev), from the environment or CLI/.env. With none of
them set the build stops and builds nothing. --dev keeps the development build apart from the release build.
--only ui and --only all also build the desktop UI (Windows): with --dev the UI is built in place (UI/out) and
<target>/Vyasa/run-ui.cmd starts it against the CLI build; without --dev electron-builder packs the app with the CLI folder
inside it as resources/Vyasa-CLI (an unpacked app and an installer, in UI/dist).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tomllib
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CLI = REPO / "CLI"
PACKAGE = CLI / "src" / "vyasa"
PRODUCT, CLI_BUILD = "Vyasa", "Vyasa-CLI"
WINDOWS = sys.platform == "win32"
LAUNCHER_NAME = "vyasa-cli.cmd" if WINDOWS else "vyasa-cli"
UI = REPO / "UI"
IGNORE = shutil.ignore_patterns("__pycache__", "*.pyc")

LAUNCHER_CMD = """@echo off
rem Vyasa CLI. Needs nothing outside this folder. Settings: config\\.env. Data (index, config.toml): data\\, or VYASA_HOME.
set "VYASA_CLI_HOME=%~dp0"
if not defined VYASA_HOME set "VYASA_HOME=%~dp0data"
set "PYTHONPATH=%~dp0app"
set "PYTHONIOENCODING=utf-8"
"%~dp0runtime\\Scripts\\python.exe" -m vyasa %*
"""
LAUNCHER_SH = """#!/bin/sh
# Vyasa CLI. Needs nothing outside this folder. Settings: config/.env. Data (index, config.toml): data/, or VYASA_HOME.
here="$(cd "$(dirname "$0")" && pwd)"
export VYASA_CLI_HOME="$here/"
export VYASA_HOME="${VYASA_HOME:-$here/data}"
export PYTHONPATH="$here/app"
export PYTHONIOENCODING=utf-8
exec "$here/runtime/bin/python" -m vyasa "$@"
"""
ENV_TEMPLATE = "# Settings for the Vyasa CLI (loaded at start; real environment variables win).\n# VYASA_HOME=\n"


def load_env() -> None:
    """VYASA_* settings from the repo-root .env, then CLI/.env, when not already in the environment."""
    for env in (REPO / ".env", CLI / ".env"):
        if env.is_file():
            for line in env.read_text(encoding="utf-8").splitlines():
                key, sep, value = line.partition("=")
                if sep and key.strip() and not key.lstrip().startswith("#"):
                    os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def project() -> dict:
    """The project table of pyproject.toml, with the version read from vyasa/__init__.py (its one home)."""
    meta = tomllib.loads((CLI / "pyproject.toml").read_text(encoding="utf-8"))["project"]
    meta["version"] = re.search(r'__version__ = "([^"]+)"', (PACKAGE / "__init__.py").read_text(encoding="utf-8")).group(1)
    return meta


def runtime_python(build: Path) -> Path:
    return build / "runtime" / ("Scripts/python.exe" if WINDOWS else "bin/python")


def build_cli(root: Path, skip_deps: bool = False) -> int:
    build = root / PRODUCT / CLI_BUILD
    build.mkdir(parents=True, exist_ok=True)
    meta = project()
    requirements = list(meta.get("dependencies", []))
    old = None
    if (build / "app" / "build.json").is_file():
        old = json.loads((build / "app" / "build.json").read_text(encoding="utf-8")).get("version")

    # 1. stage the new app beside the old one and swap it in last, so a failure leaves the old build whole
    staged = build / "app.new"
    shutil.rmtree(staged, ignore_errors=True)
    shutil.copytree(PACKAGE, staged / "vyasa", ignore=IGNORE)
    try:
        commit = subprocess.check_output(["git", "-C", str(REPO), "rev-parse", "--short", "HEAD"], text=True, stderr=subprocess.DEVNULL).strip()
    except Exception:  # noqa: BLE001 - a build outside a git checkout has no commit
        commit = None
    (staged / "build.json").write_text(json.dumps({"version": meta["version"], "built_at": datetime.now().isoformat(timespec="seconds"),
                                                   "commit": commit, "python": sys.version.split()[0]}, indent=2), encoding="utf-8")

    # 2. the runtime environment and its requirements; the framework comes from the package index
    notes = []
    py = runtime_python(build)
    if not skip_deps:
        if not py.exists():
            subprocess.check_call([sys.executable, "-m", "venv", str(build / "runtime")])
            notes.append("runtime environment created")
        mark = build / "runtime" / ".requirements"
        wanted = "\n".join(requirements)
        if not mark.exists() or mark.read_text(encoding="utf-8") != wanted:
            subprocess.check_call([str(py), "-m", "pip", "install", "--disable-pip-version-check", *requirements])
            mark.write_text(wanted, encoding="utf-8")
            notes.append("requirements installed: " + ", ".join(requirements))

    shutil.rmtree(build / "app", ignore_errors=True)
    staged.rename(build / "app")

    # 3. config and data are yours: created once, never overwritten
    (build / "config").mkdir(exist_ok=True)
    if not (build / "config" / ".env").exists():
        (build / "config" / ".env").write_text(ENV_TEMPLATE, encoding="utf-8")
        notes.append("config/.env created")
    (build / "data").mkdir(exist_ok=True)
    # no config.toml is seeded: workspace roots are yours; add them in the app (Add workspace) or copy CLI/examples/config.toml to data/
    launcher = build / LAUNCHER_NAME
    launcher.write_text(LAUNCHER_CMD if WINDOWS else LAUNCHER_SH, encoding="utf-8", newline="\r\n" if WINDOWS else "\n")
    if not WINDOWS:
        launcher.chmod(0o755)

    # 4. check the build with the launcher
    if py.exists():
        result = subprocess.run([str(launcher), "version"], capture_output=True, text=True, cwd=str(root))
        if result.returncode:
            print(f"the built launcher failed:\n{result.stdout}{result.stderr}", file=sys.stderr)
            return 1
        print(result.stdout.strip())
    print(f"\nbuilt {meta['version']} at {build}" + (f" (was {old})" if old else " (first build)"))
    print("\n".join(f"- {note}" for note in notes))
    return 0


def build_ui(root: Path, dev: bool) -> int:
    """Build the desktop UI. Dev: electron-vite build in place and a run-ui launcher. Release: electron-builder with the CLI build inside."""
    cli_build = root / PRODUCT / CLI_BUILD
    launcher = cli_build / LAUNCHER_NAME
    if not (UI / "node_modules").is_dir() and subprocess.call("npm install", cwd=UI, shell=True):
        return 1
    if dev:
        if subprocess.call("npm run build", cwd=UI, shell=True):
            return 1
        if WINDOWS:
            run = root / PRODUCT / "run-ui.cmd"
            lines = ["@echo off", f'set "VYASA_CLI={launcher}"', f'cd /d "{UI}"', f'"{UI / "node_modules" / ".bin" / "electron.cmd"}" .']
            run.write_text("\r\n".join(lines) + "\r\n", encoding="ascii")
        else:
            run = root / PRODUCT / "run-ui.sh"
            lines = ["#!/bin/sh", f'export VYASA_CLI="{launcher}"', f'cd "{UI}"', f'exec "{UI / "node_modules" / ".bin" / "electron"}" . "$@"']
            run.write_text("\n".join(lines) + "\n", encoding="utf-8")
            run.chmod(0o755)
        print(chr(10) + f"dev UI built. Run: {run}   (CLI: {launcher})")
        return 0
    env = {**os.environ, "VYASA_CLI_BUNDLE": str(cli_build)}
    if WINDOWS:
        return subprocess.call("npm run dist", cwd=UI, shell=True, env=env)
    if subprocess.call("npm run build && npx electron-builder --linux dir --config electron-builder.config.cjs", cwd=UI, shell=True, env=env):
        return 1
    unpacked = UI / "dist" / "linux-unpacked"
    if unpacked.is_dir():
        app_dest = root / PRODUCT / "Vyasa-App"
        shutil.rmtree(app_dest, ignore_errors=True)
        shutil.copytree(unpacked, app_dest, symlinks=True)
        run = root / PRODUCT / "run-ui.sh"
        run.write_text("#!/bin/sh\nhere=\"$(cd \"$(dirname \"$0\")\" && pwd)\"\nexec \"$here/Vyasa-App/vyasa-ui\" \"$@\"\n", encoding="utf-8")
        run.chmod(0o755)
        print(f"\nrelease UI built at {app_dest}. Run: {run}")
    return 0


def resolve_target(explicit: Path | None, dev: bool) -> tuple[Path | None, str]:
    name = "VYASA_DEV_PATH" if dev else "VYASA_BUILD_PATH"
    raw = str(explicit or os.environ.get(name) or "").strip().strip('"')
    if not raw:
        return None, f"{name} is not set (environment, .env or CLI/.env) and no --target was given"
    target = Path(raw).expanduser()
    try:
        target.mkdir(parents=True, exist_ok=True)
    except OSError as error:
        return None, f"the build folder '{raw}' is not usable: {error}"
    return target, ""


def main(argv: list[str] | None = None) -> int:
    load_env()
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--target", type=Path, help="the build folder (default: VYASA_BUILD_PATH, or VYASA_DEV_PATH with --dev)")
    parser.add_argument("--only", choices=["all", "cli", "ui"], default="all", help="cli: the CLI build; ui: the desktop UI (needs the CLI build in the target); all: both")
    parser.add_argument("--skip-deps", action="store_true", help="do not create the runtime environment or install the framework")
    parser.add_argument("--dev", action="store_true", help="development build: uses VYASA_DEV_PATH; the UI is built in place, with no installer")
    args = parser.parse_args(argv)
    target, reason = resolve_target(args.target, args.dev)
    if target is None:
        print(f"error: {reason}. Nothing was built.", file=sys.stderr)
        return 2
    code = build_cli(target, args.skip_deps) if args.only in ("all", "cli") else 0
    if code == 0 and args.only in ("all", "ui"):
        code = build_ui(target, args.dev)
    return code


if __name__ == "__main__":
    sys.exit(main())
