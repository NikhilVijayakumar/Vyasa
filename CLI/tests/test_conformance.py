import io
import json
import tempfile
import unittest
from pathlib import Path

from vyasa.adapters.cli.main import main

RULES = {"framework": "demo", "version": "1", "rules": [
    {"id": "no-hex", "kind": "forbid", "severity": "action", "title": "Hard-coded color", "recommendation": "Use a token",
     "pattern": r"#[0-9a-fA-F]{6}\b", "include": ["src/**/*.tsx"]},
    {"id": "strings", "kind": "same-keys", "severity": "action", "title": "Language keys differ", "recommendation": "Translate",
     "pattern": r"^\s*'([^']+)':", "include": ["src/**/strings/*.ts"]},
    {"id": "has-strings", "kind": "require", "severity": "attention", "title": "No strings folder", "recommendation": "Add it",
     "path": "src/strings"}]}


class Conform(unittest.TestCase):
    def run_on(self, files, rules=RULES):
        with tempfile.TemporaryDirectory() as tmp:
            for name, text in {**files, "../fw/conformance/rules.json": json.dumps(rules)}.items():
                path = Path(tmp, "repo", name).resolve()
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            out = io.StringIO()
            code = main(["conform", str(Path(tmp, "repo")), "--framework", str(Path(tmp, "fw"))], out=out)
            return code, json.loads(out.getvalue())

    def test_violations_have_file_and_line(self):
        code, report = self.run_on({"src/a.tsx": "x\ncolor: '#ffffff'\n", "src/strings/en.ts": "'a': 'A',\n'b': 'B',\n",
                                    "src/strings/hi.ts": "'a': 'A',\n"})
        self.assertEqual(code, 1)
        found = {f["rule"]: f for f in report["findings"]}
        self.assertEqual(found["no-hex"]["location"], "src/a.tsx:2")
        self.assertEqual(found["strings"]["location"], "src/strings/hi.ts")
        self.assertIn("b", found["strings"]["evidence"])
        self.assertNotIn("has-strings", found)

    def test_conforming(self):
        code, report = self.run_on({"src/strings/en.ts": "'a': 'A',\n"})
        self.assertEqual((code, report["findings"]), (0, []))

    def test_bad_rules_are_not_success(self):
        code, report = self.run_on({"src/a.tsx": ""}, {"framework": "demo", "rules": [{"id": "x"}]})
        self.assertEqual(report["error"]["code"], "INVALID_INPUT")
        self.assertNotEqual(code, 0)


if __name__ == "__main__":
    unittest.main()
