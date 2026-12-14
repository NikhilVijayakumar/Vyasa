import io
import json
import tempfile
import unittest
from pathlib import Path

from vyasa.adapters.cli.main import main


class Team(unittest.TestCase):
    def test_stacks_come_from_manifests_and_corrections_are_kept(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp, "repo")
            (repo / "UI").mkdir(parents=True)
            (repo / "UI/package.json").write_text(json.dumps({"dependencies": {"react": "1", "@nikhilvijayakumar/prati": "1"}, "devDependencies": {"electron": "1"}}))
            (repo / "pyproject.toml").write_text('[project]\nname="x"\ndependencies=["CrewAI[tools]>=1", "nikhi-adhara-sutra"]\n')

            def run(*args):
                out = io.StringIO()
                code = main(["team", str(repo), *args], environ={"VYASA_HOME": str(Path(tmp, "home"))}, out=out)
                return code, json.loads(out.getvalue())

            code, report = run()
            names = [s["stack"] for s in report["stacks"]]
            self.assertEqual((code, names), (0, ["Desktop app (Electron)", "Python CLI", "Agent backend (Amsha)"]))  # electron wins over static web
            self.assertEqual(sorted(report["frameworks"]), ["adhara-sutra", "prati"])
            run("--remove", "Python CLI", "--add", "Static web (React)")
            kept = run()[1]
            self.assertEqual([(s["stack"], s["source"]) for s in kept["stacks"]],
                             [("Desktop app (Electron)", "detected"), ("Agent backend (Amsha)", "detected"), ("Static web (React)", "added")])
            self.assertIsNone(report["isFramework"])
            (repo / "pyproject.toml").write_text('[project]\nname="Amsha"\ndependencies=["crewai"]\n')
            framework = run()[1]
            self.assertEqual(framework["isFramework"], "amsha")
            self.assertEqual(framework["stacks"][0]["stack"], "Framework change: Amsha")
            self.assertEqual(run("--add", "Cobol")[1]["error"]["code"], "INVALID_INPUT")


if __name__ == "__main__":
    unittest.main()
