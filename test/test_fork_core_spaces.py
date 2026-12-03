"""This fork's space list for shepherdr-task (FORK.md; fork_spaces.doc_spaces, read by launch.core_spaces): Shepherdr
3.2's live list (the shared document's "shepherdr" key), not the Herdr window's stale copy ("herdr-app"). A fake
docs.json in a throwaway XDG_STATE_HOME: no herdr-core is read."""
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

# The window's list, carried over once: what it had then.
OLD = [{"id": "sp1", "name": "shop", "folder": "/s", "tabs": []},
       {"id": "sp2", "name": "gone", "folder": "/g", "tabs": []}]
# The service's list, as service/model.ts writes it: Home, the carried-over spaces, one made since in the web app,
# and a linked machine's space (machine set; its id bare, like this machine's).
LIVE = [{"id": "home", "name": "Home", "folder": "/h", "machine": None, "at": 1},
        {"id": "sp1", "name": "shop", "folder": "/s", "machine": None, "at": 1},
        {"id": "sp9", "name": "fresh", "folder": "/f", "machine": None, "at": 2},
        {"id": "sp7", "name": "docker", "folder": "/d", "machine": "vmb", "at": 2},
        {"id": "sp8", "name": "nofolder", "folder": "", "machine": None, "at": 2}]


class CoreSpaces(unittest.TestCase):
    def docs(self, doc, core=None):
        state = tempfile.mkdtemp()
        self.addCleanup(__import__("shutil").rmtree, state)
        d = os.path.join(state, "herdr-core", SESSION)
        os.makedirs(d)
        with open(os.path.join(d, "docs.json"), "w") as f:
            json.dump(doc, f)
        if core is not None:
            with open(os.path.join(d, "core.json"), "w") as f:
                json.dump(core, f)
        p = mock.patch.dict(os.environ, {"XDG_STATE_HOME": state})
        p.start()
        self.addCleanup(p.stop)

    def ids(self):
        return [x["id"] for x in launch.core_spaces()]

    def test_both_documents_the_live_list_wins(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": LIVE}}})
        self.assertEqual(self.ids(), ["home", "sp1", "sp9"])

    def test_a_space_only_in_the_live_list_is_accepted_by_id_and_by_name(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": LIVE}}})
        self.assertEqual(fork_spaces.space_arg("sp9"), "sp9")
        self.assertEqual(fork_spaces.space_arg("fresh"), "sp9")

    def test_another_machines_space_is_not_taken_for_a_local_one(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": LIVE}}})
        with self.assertRaises(Fail) as e:
            fork_spaces.space_arg("docker")
        self.assertNotIn("sp7", str(e.exception))
        with self.assertRaises(Fail):
            fork_spaces.space_arg("sp7")
        self.assertEqual(fork_spaces.space_arg("vmb/sp7"), "sp7")  # named with its machine, as before

    def test_a_space_only_in_the_old_list_is_refused(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": LIVE}}})
        with self.assertRaises(Fail):
            fork_spaces.space_arg("gone")

    def test_only_the_old_document_falls_back_to_it(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}})
        self.assertEqual(self.ids(), ["sp1", "sp2"])
        self.assertEqual(fork_spaces.space_arg("gone"), "sp2")
        # a linked machine with no Serve from record: a space made on the host since isn't in the old copy
        self.assertEqual(fork_spaces.space_arg("sp9"), "sp9")
        self.assertEqual(fork_spaces.space_arg("fresh"), "fresh")
        with self.assertRaises(Fail):
            fork_spaces.space_arg("null")  # an Assistant without its labels
        self.docs({"herdr-app": {"value": {"spaces": OLD + [dict(OLD[0], id="sp3")]}}})
        with self.assertRaises(Fail):
            fork_spaces.space_arg("shop")  # two spaces named it: a name, ambiguous

    def test_an_empty_live_list_is_not_replaced_by_the_old_one(self):
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": []}}})
        self.assertEqual(self.ids(), [])
        self.assertEqual(fork_spaces.space_arg("anything"), "anything")  # no list: unchecked, as before
        for v in ("null", "vm/null"):
            with self.assertRaises(Fail):
                fork_spaces.space_arg(v)

    def test_odd_shapes_read_as_no_list(self):
        for doc in ({}, {"shepherdr": None}, {"shepherdr": {"value": None}}, {"shepherdr": {"value": {"spaces": "x"}}},
                    {"shepherdr": "x", "herdr-app": {"value": {"spaces": OLD}}}, [], None, [1], "x"):
            self.assertIsInstance(fork_spaces.doc_spaces(doc), list, doc)

    def test_a_document_that_is_no_object_passes_unchecked(self):
        self.docs([1])
        self.assertEqual(fork_spaces.space_arg("sp9"), "sp9")

    def test_a_31_document_without_spaces_falls_back(self):
        self.docs({"shepherdr": {"value": {"tasks.pinned": []}}, "herdr-app": {"value": {"spaces": OLD}}})
        self.assertEqual(self.ids(), ["sp1", "sp2"])

    def test_served_by_another_machine_passes_unchecked(self):
        """A linked machine (or a former host) keeps only a stale copy: the live list is the host's."""
        stale = {"herdr-app": {"value": {"spaces": OLD}}, "shepherdr.host": {"value": {"id": "M", "at": 1}}}
        self.docs(stale, core={"id": "L"})
        self.assertEqual(fork_spaces.space_arg("made-on-the-host"), "made-on-the-host")
        with self.assertRaises(Fail):
            fork_spaces.space_arg("null")
        self.docs(dict(stale, shepherdr={"value": {"spaces": LIVE}}), core={"id": "M"})  # names this machine
        with self.assertRaises(Fail):
            fork_spaces.space_arg("made-on-the-host")
        self.docs(dict(stale, shepherdr={"value": {"spaces": LIVE}}))  # no core.json: unchecked, the safe way
        self.assertEqual(fork_spaces.space_arg("made-on-the-host"), "made-on-the-host")
        # a former host: its own live list frozen when Serve from moved
        self.docs(dict(stale, shepherdr={"value": {"spaces": LIVE}}), core={"id": "L"})
        self.assertEqual(fork_spaces.space_arg("made-on-the-host"), "made-on-the-host")

    def test_everything_is_home_in_the_live_list(self):
        self.docs({"shepherdr": {"value": {"spaces": [dict(LIVE[0], folder=os.path.expanduser("~"))] + LIVE[1:]}}})
        self.assertEqual(launch.everything_of(launch.core_spaces()), "home")

    def test_the_folder_lookup_sees_the_new_space(self):
        from shepherdr_task import assistant_settings
        self.docs({"herdr-app": {"value": {"spaces": OLD}}, "shepherdr": {"value": {"spaces": LIVE}}})
        self.assertEqual(assistant_settings.space_folder("sp9"), "/f")
        self.assertEqual(launch.everything_of(launch.core_spaces()), None)  # /h isn't this run's HOME


if __name__ == "__main__":
    unittest.main()
