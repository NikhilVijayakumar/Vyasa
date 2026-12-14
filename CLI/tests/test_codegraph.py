import io
import json
import tempfile
import unittest
from pathlib import Path

from vyasa.adapters.cli.main import main

FILES = {
    "tsconfig.json": json.dumps({"compilerOptions": {"paths": {"@app/*": ["src/*"]}}}),
    "src/repo/users.ts": "export const users = 1\n",
    "src/viewmodel/useUsers.ts": "import { users } from '@app/repo/users'\n",
    "src/view/Page.tsx": "// import x from './nothing'\nimport {\n  users,\n} from '../repo/users'\nimport type { T } from './types'\n",
    "src/view/types.ts": "import { Page } from './Page'\nexport type T = 1\n",
    "src/pkg/__init__.py": "",
    "src/pkg/a.py": "from . import b\n",
    "src/pkg/b.py": "from pkg.a import thing\n",
}
RULES = {"framework": "demo", "rules": [
    {"id": "layer", "kind": "forbid-import", "severity": "action", "title": "t", "recommendation": "r", "from": ["**/view/**"], "to": ["**/repo/**"]},
    {"id": "cycle", "kind": "no-cycles", "severity": "attention", "title": "t", "recommendation": "r"}]}


class CodeGraph(unittest.TestCase):
    def run_on(self, *args):
        with tempfile.TemporaryDirectory() as tmp:
            for name, text in {**{f"repo/{k}": v for k, v in FILES.items()}, "fw/conformance/rules.json": json.dumps(RULES)}.items():
                path = Path(tmp, name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            out = io.StringIO()
            code = main([args[0], str(Path(tmp, "repo")), *(a.replace("FW", str(Path(tmp, "fw"))) for a in args[1:])], out=out)
            return code, json.loads(out.getvalue())

    def test_impact_follows_aliases_and_indirect_importers(self):
        code, report = self.run_on("graph", "--impact", "src/repo/users.ts")
        self.assertEqual(code, 0)
        self.assertEqual([(d["path"], d["distance"]) for d in report["impact"]["src/repo/users.ts"]],
                         [("src/view/Page.tsx", 1), ("src/viewmodel/useUsers.ts", 1), ("src/view/types.ts", 2)])
        self.assertEqual(report["cycles"], [["src/pkg/a.py", "src/pkg/b.py"]])  # the type-only import makes no cycle

    def test_import_rules_name_file_and_line(self):
        code, report = self.run_on("conform", "--framework", "FW")
        found = {f["rule"]: f for f in report["findings"]}
        self.assertEqual(code, 1)
        self.assertEqual(found["layer"]["location"], "src/view/Page.tsx:4")
        self.assertIn("src/pkg/b.py", found["cycle"]["evidence"])
        self.assertEqual(report["notChecked"], [])

    def test_unknown_file_is_refused(self):
        code, report = self.run_on("graph", "--impact", "src/none.ts")
        self.assertEqual(report["error"]["code"], "INVALID_INPUT")


if __name__ == "__main__":
    unittest.main()
