"""This fork's --space resolution (FORK.md; mods/tasks/bin/shepherdr_task/fork_spaces.py): shepherdr-task keeps a
space's id, never its name. The space list (launch.core_spaces) is faked: no herdr-core is read."""
import home_guard  # noqa: F401  (first: every test on a throwaway home, never the real one)
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(ROOT, "mods", "tasks", "bin"))
from shepherdr_task import fork_spaces, launch  # noqa: E402
from shepherdr_task.base import Fail, SESSION  # noqa: E402

SPACES = [
    {"id": "spce1252", "name": "agent-workspace", "folder": "/w"},
    {"id": "sp7", "name": "shop", "folder": "/s"},
    {"id": "sp8", "name": "shop", "folder": "/s2"},
]


class SpaceArg(unittest.TestCase):
    def test_an_id_passes_bare(self):
        self.assertEqual(fork_spaces.space_arg("spce1252", SPACES), "spce1252")
        self.assertEqual(fork_spaces.space_arg("sp7", SPACES), "sp7")

    def test_another_machines_id_passes_bare(self):
        self.assertEqual(fork_spaces.space_arg("vm/sp3", SPACES), "sp3")

    def test_a_unique_name_becomes_its_id(self):
        self.assertEqual(fork_spaces.space_arg("agent-workspace", SPACES), "spce1252")

    def test_anything_else_fails_listing_the_spaces(self):
        with self.assertRaises(Fail) as e:
            fork_spaces.space_arg("agent-worksp", SPACES)
        self.assertIn("agent-workspace (spce1252)", str(e.exception))
        self.assertIn("shop (sp8)", str(e.exception))
        # an Assistant without its space labels passes the word "null"
        with self.assertRaises(Fail):
            fork_spaces.space_arg("null", SPACES)
        # a name two spaces share names neither
        with self.assertRaises(Fail) as e:
            fork_spaces.space_arg("shop", SPACES)
        self.assertIn("2 spaces are named 'shop'", str(e.exception))

    def test_read_from_shepherdrs_own_space_list(self):
        """The real reader: herdr-core's shared document in Shepherdr's session (launch.core_spaces)."""
        with tempfile.TemporaryDirectory() as state:
            d = os.path.join(state, "herdr-core", SESSION)
            os.makedirs(d)
            with open(os.path.join(d, "docs.json"), "w") as f:
                json.dump({"shepherdr": {"value": {"spaces": SPACES + [{"id": "x", "name": "far", "folder": "/f", "machine": "vm"}]}}}, f)
            with mock.patch.dict(os.environ, {"XDG_STATE_HOME": state}):
                self.assertEqual(fork_spaces.space_arg("agent-workspace"), "spce1252")
                with self.assertRaises(Fail):
                    fork_spaces.space_arg("far")  # another machine's space isn't this machine's

    def test_no_list_passes_as_before(self):
        with mock.patch.object(launch, "core_spaces", return_value=[]):
            self.assertEqual(fork_spaces.space_arg("agent-workspace"), "agent-workspace")
        with mock.patch.object(launch, "core_spaces", side_effect=Fail("refused")):
            self.assertEqual(fork_spaces.space_arg("shop"), "shop")

    def test_commands_read_space_through_it(self):
        """Every --space a person gives in commands.py and automations.py goes through space_arg."""
        for f, n in (("commands.py", 6), ("automations.py", 1)):
            with open(os.path.join(ROOT, "mods", "tasks", "bin", "shepherdr_task", f), encoding="utf-8") as fh:
                src = fh.read()
            self.assertEqual(src.count("space_arg(args.space)"), n, f)


if __name__ == "__main__":
    unittest.main()
