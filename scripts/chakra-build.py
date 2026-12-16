"""Vyasa for the Chakra host: python scripts/chakra-build.py --env dev|pre|prp|pro --out <folder>

The folder gets the renderer, the main process as `chakra-main.cjs` (with node-pty beside it) and the CLI build, `Vyasa-CLI`.
ponytail: the CLI is Vyasa's own build (a venv), so the machine needs Python; freeze it with PyInstaller to ship without.
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UI = ROOT / "UI"
NPM = "npm.cmd" if sys.platform == "win32" else "npm"


def write_repos(target: Path) -> None:
    """The product repositories of this machine, resolved now, so the installed app finds them with nothing to set up."""
    sys.path.insert(0, str(ROOT / "CLI" / "src"))
    from vyasa.application import repos

    source = next(f for f in (ROOT / "repos.env", ROOT / "repos.env.example") if f.is_file())
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text("".join(f"{product}={path.as_posix()}\n" for product, path in repos.read(source).items() if path.is_dir()), encoding="utf-8")


def build(out: Path) -> None:
    if not (UI / "node_modules" / "electron-vite" / "package.json").is_file():
        subprocess.run([NPM, "ci"], cwd=UI, check=True)
    subprocess.run([NPM, "run", "build"], cwd=UI, check=True)
    shutil.copytree(UI / "out" / "renderer", out, dirs_exist_ok=True)
    subprocess.run(
        [NPM, "exec", "--offline", "--", "esbuild", "src/main/index.ts", "--bundle", "--platform=node", "--format=cjs",
         "--external:electron", "--external:node-pty", f"--outfile={out / 'chakra-main.cjs'}"],
        cwd=UI, check=True)
    shutil.copytree(UI / "node_modules" / "node-pty", out / "node_modules" / "node-pty",
                    ignore=shutil.ignore_patterns("src", "deps", "third_party", "*.pdb"))
    with tempfile.TemporaryDirectory(prefix="vyasa-cli-") as folder:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build.py"), "--only", "cli", "--target", folder], cwd=ROOT, check=True)
        shutil.copytree(Path(folder) / "Vyasa" / "Vyasa-CLI", out / "Vyasa-CLI", ignore=shutil.ignore_patterns("__pycache__"))
    write_repos(out / "Vyasa-CLI" / "app" / "vyasa" / "data" / "repos.env")
    version = json.loads((UI / "package.json").read_text("utf-8"))["version"]
    manifest = {"name": "Vyasa", "version": version, "entry": "index.html", "backend": {"path": "Vyasa-CLI"},
                "main": {"path": "chakra-main.cjs", "electron": True}}
    (out / "chakra-app.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (out / "about").mkdir(exist_ok=True)
    (out / "about" / "about.json").write_text(
        json.dumps({"description": "Development engine: what exists across your repositories, with rules, skills and coding agents."}) + "\n",
        encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env", required=True, choices=["dev", "pre", "prp", "pro"])
    parser.add_argument("--out", required=True, type=Path)
    build(parser.parse_args().out.resolve())


if __name__ == "__main__":
    main()
