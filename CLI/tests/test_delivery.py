import tempfile
import unittest
from pathlib import Path
from unittest import mock

from vyasa.application import delivery, team
from vyasa.domain.index import IndexStoreError


class Delivery(unittest.TestCase):
    def test_a_new_repository_keeps_its_stacks_its_link_and_the_time_spent(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp, "work")
            work.mkdir()
            env = {"VYASA_HOME": str(Path(tmp, "home"))}
            configured = {"data": {"workspaces": [{"root": str(work)}]}}
            with mock.patch.object(delivery.operations, "workspaces", return_value=configured):
                made = delivery.create_repository(env, str(work), "shop", ["Python CLI"])["path"]
                self.assertTrue(Path(made, ".git").is_dir())
                self.assertEqual([s["stack"] for s in team.propose(made, [], [], env)["stacks"]], ["Python CLI"])
                for root, name in ((str(work), "shop"), (str(work), "../out"), (tmp, "other")):
                    with self.assertRaises(IndexStoreError):
                        delivery.create_repository(env, root, name, ["Python CLI"])
            delivery.link(env, "p1", "SPRJ001")
            delivery.add_time(env, "p1", "LOCAL", 15)
            self.assertEqual(delivery.add_time(env, "p1", "LOCAL", 15), {"seconds": 30})
            with self.assertRaises(IndexStoreError):
                delivery.add_time(env, "p1", "LOCAL", 3600)
            with mock.patch.object(delivery, "_checkout", return_value=made):
                seen = delivery.view(env, "p1", "LOCAL")
            self.assertEqual((seen["studioProject"], seen["seconds"], seen["stacks"][0]["source"]), ("SPRJ001", 30, "added"))


if __name__ == "__main__":
    unittest.main()
