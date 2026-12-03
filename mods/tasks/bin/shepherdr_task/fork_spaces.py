"""Fork (nishitpatel92): --space resolved against this machine's spaces (launch.core_spaces, Shepherdr's own list:
the shared document's "shepherdr" spaces, doc_spaces below).

A task keeps the space it was given, and the Tasks pane, the sidebar's live tasks and the labels on its agents all
compare space ids. Given a name (`--space agent-workspace`), shepherdr-task used to keep the name, so the task showed
under no space. Now: an id passes bare, as before, and so does "machine/id"
(another machine's space, not listed here); a name exactly one space here has becomes that space's id; anything else
fails, listing the spaces. It passes as before, unchecked, where the list is empty or can't be read (no herdr-core
document here, a machine that only runs tasks, or one whose document lists no space of its own with a folder:
launch.core_spaces leaves those out), where Serve from's record says another machine serves (served_elsewhere), and
where only the Herdr window's old copy is here and the value is in it by no id or name (a space made since).
"null" (an Assistant without its labels, "machine/null" too) is refused everywhere, also where no list is read.
"""

from .base import Fail
from .settings import bare


def doc_spaces(doc):
    """The spaces list in herdr-core's shared document (docs.json, Shepherdr's session), for launch.core_spaces.

    Shepherdr 3.2's service keeps the live list under "shepherdr" (service/model.ts: {id, name, folder, machine, at};
    machine null for this machine's own, a linked machine's name otherwise, id "home" for Home). "herdr-app" is the
    Herdr window's list, carried over into it once and never updated since, so a space made in the web app is only in
    the new one. The old key is read only when the new one holds no list: a machine whose service hasn't written its
    document yet (tasks only, or before its first start on 3.2), where the window's list is still the best there is.
    core_spaces keeps its own filter (this machine's, with a folder, no "/" in the id) on what this returns."""
    live = _list(doc, "shepherdr")
    return live if live is not None else (_list(doc, "herdr-app") or [])


def _list(doc, key):
    """doc[key].value.spaces when it is a list, else None."""
    v = doc[key].get("value") if isinstance(doc, dict) and isinstance(doc.get(key), dict) else None
    return v.get("spaces") if isinstance(v, dict) and isinstance(v.get("spaces"), list) else None


def local_spaces():
    """[{id, name, ...}] of this machine's spaces, or None when there are none to read (3.2 has no window to ask:
    every machine Shepherdr serves keeps at least its home space) or another machine serves (served_elsewhere)."""
    from .launch import core_spaces
    if served_elsewhere():
        return None
    try:
        spaces = core_spaces()
    except Fail:  # refused outside the real environment (base.guard)
        return None
    return spaces or None


def has_live_list():
    """Whether this machine's document holds Shepherdr's live list (the "shepherdr" key's spaces), not only the
    window's old copy (doc_spaces' fallback)."""
    from .home import _core_file
    return _list(_core_file("docs.json"), "shepherdr") is not None


def served_elsewhere():
    """Whether Serve from's record (herdr-core document "shepherdr.host", which linked machines hold too) names another
    machine. The live list is then the host's, and this machine's own document holds at most a stale copy (the window's,
    or its own list frozen when it stopped serving), so --space can't be checked here: it passes as before. The same
    test as upstream's home.py (main_here) and machines.py (the record against core.json's id): a sync that changes
    theirs changes this one."""
    from .home import _core_file
    doc = _core_file("docs.json")
    rec = (doc.get("shepherdr.host") if isinstance(doc, dict) else None) or {}
    rec = rec.get("value") if isinstance(rec, dict) else None
    me = _core_file("core.json")
    return isinstance(rec, dict) and bool(rec.get("id")) and rec["id"] != (me.get("id") if isinstance(me, dict) else None)


def space_arg(value, spaces=None):
    """--space's value as the space id shepherdr-task keeps (bare); a Fail when it names no one space."""
    if not value:
        return value
    if bare(value) == "null":  # an Assistant without its space labels, wherever it is
        raise Fail("No space 'null': pass a space's id or name.")
    if "/" in value:  # "machine/id": another machine's space, whose list isn't here to check against
        return bare(value)
    live = True
    if spaces is None:
        spaces, live = local_spaces(), has_live_list()
    if spaces is None:
        return bare(value)
    if any(bare(s["id"]) == bare(value) for s in spaces):
        return bare(value)
    named = [s for s in spaces if (s.get("name") or "") == value]
    if len(named) == 1:
        return bare(named[0]["id"])
    # only the window's old copy here: a space made since isn't in it, so a miss isn't proof
    if not live and not named:
        return bare(value)
    listed = ", ".join(f"{s.get('name') or '(no name)'} ({s['id']})" for s in spaces) or "none (this machine has no spaces)"
    if named:
        raise Fail(f"{len(named)} spaces are named {value!r}: pass the id of one. Spaces: {listed}")
    raise Fail(f"No space {value!r}. Pass a space's id or name: {listed}")
