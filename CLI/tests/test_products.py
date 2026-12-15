import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from vyasa.application import delivery, products
from vyasa.domain.index import IndexStoreError


def _home(tmp: str) -> dict:
    home = Path(tmp, "chakra")
    (home / "riddhi" / "dhi").mkdir(parents=True)
    dhi = sqlite3.connect(home / "riddhi" / "dhi" / "dhi.sqlite")
    dhi.execute("CREATE TABLE records (kind, id, data, updated_at, updated_by, is_deleted)")
    for rid, data in (("CO001", {"name": "{company} Entertainment", "apps": []}),
                      ("CO002", {"name": "{company} Software Solution", "apps": ["chakra", "smrithi", "vyasa"]})):
        dhi.execute("INSERT INTO records VALUES ('companies', ?, ?, 0, '', 0)", (rid, json.dumps(data)))
    dhi.commit()
    studio = sqlite3.connect(home / "riddhi" / "riddhi.sqlite")
    studio.execute("CREATE TABLE c_virtual_employees (id, name, app, status, is_deleted, role_template_id)")
    studio.execute("CREATE TABLE c_role_templates (id, name, section, level)")
    studio.execute("INSERT INTO c_role_templates VALUES ('R1', 'Chakra Product Owner', 'Product', 'owner'), ('R2', 'General Product Owner', 'Product', 'owner')")
    studio.execute("INSERT INTO c_virtual_employees VALUES ('E1', 'Ada', 'vyasa', 'active', 0, 'R1'), ('E2', 'Bo', 'vyasa', 'active', 0, 'R2')")
    studio.commit()
    return {"CHAKRA_HOME": str(home), "VYASA_HOME": str(Path(tmp, "vyasa")), "CHAKRA_COMPANY_NAME": "Acme"}


class Products(unittest.TestCase):
    def test_products_come_from_the_company_that_lists_vyasa_with_their_owners_and_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = _home(tmp)
            seen = products.listing(env)
            self.assertEqual(seen["company"]["name"], "Acme Software Solution")
            self.assertEqual([p["key"] for p in seen["products"]], ["chakra", "smriti", "vyasa"])
            self.assertEqual(seen["products"][0]["owner"]["name"], "Ada")
            self.assertIsNone(seen["products"][1]["owner"])
            self.assertEqual(seen["generalOwner"]["name"], "Bo")
            products.link(env, "chakra", "p1", "Chakra")
            delivery.link(env, "p1", "SPRJ001")  # another writer of the same file keeps the product links
            self.assertEqual(products.listing(env)["products"][0]["repository"], {"id": "p1", "name": "Chakra"})
            with self.assertRaises(IndexStoreError):
                products.link(env, "entertainment", "p1", "x")
            with self.assertRaises(IndexStoreError):  # the repository must be the linked one
                products.approve(env, "chakra", "other", ["Python CLI"], ["Ada"], "LOCAL")
            products.approve(env, "chakra", "p1", ["Python CLI", "Agent backend"], ["Ada"], "LOCAL")
            self.assertEqual(products.listing(env)["products"][0]["approval"], {"id": "p1", "stacks": ["Agent backend", "Python CLI"], "employees": ["Ada"], "by": "LOCAL"})
            self.assertEqual(products.listing(env)["products"][0]["repository"]["id"], "p1")

    def test_no_dhi_means_no_products(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(products.listing({"CHAKRA_HOME": tmp, "VYASA_HOME": tmp})["products"], [])


if __name__ == "__main__":
    unittest.main()
