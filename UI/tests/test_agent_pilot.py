"""Exercise the generated pilot in a disposable repository layout."""

import hashlib
import shutil
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path


class AgentPilotTest(unittest.TestCase):
    def test_generation_is_idempotent_and_reviewer_requests_read_only(self):
        source = Path(__file__).resolve().parents[1] / 'docs/openspec-subagent-workflow/install-pilot.py'
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            installer = root / 'docs/openspec-subagent-workflow/install-pilot.py'
            installer.parent.mkdir(parents=True)
            shutil.copyfile(source, installer)
            subprocess.run([sys.executable, str(installer)], check=True, capture_output=True, text=True)
            generated = sorted(path for folder in ('.codex', '.claude', '.opencode') for path in (root / folder).rglob('*') if path.is_file())
            self.assertEqual(len(generated), 16)
            project = source.parents[2]
            for path in generated:
                self.assertEqual(path.read_bytes(), (project / path.relative_to(root)).read_bytes(), str(path.relative_to(root)))
            before = {path: (hashlib.sha256(path.read_bytes()).digest(), path.stat().st_mtime_ns) for path in generated}
            config = tomllib.loads((root / '.codex/config.toml').read_text(encoding='utf-8'))
            self.assertEqual(len(config['agents']), 5)
            reviewer = tomllib.loads((root / '.codex/agents/vyasa-reviewer.toml').read_text(encoding='utf-8'))
            self.assertEqual(reviewer['sandbox_mode'], 'read-only')
            self.assertNotIn('approval_policy', reviewer)
            subprocess.run([sys.executable, str(installer)], check=True, capture_output=True, text=True)
            after = {path: (hashlib.sha256(path.read_bytes()).digest(), path.stat().st_mtime_ns) for path in generated}
            self.assertEqual(before, after)


if __name__ == '__main__':
    unittest.main()
