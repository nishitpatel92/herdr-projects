"""Fork (nishitpatel92): --space resolved against this machine's spaces (launch.core_spaces, Shepherdr's own list).

A task keeps the space it was given, and the Tasks pane, the sidebar's live tasks and the labels on its agents all
compare space ids. Given a name (`--space agent-workspace`), shepherdr-task used to keep the name, so the task showed
under no space. Now: an id passes bare, as before, and so does "machine/id"
(another machine's space, not listed here); a name exactly one space here has becomes that space's id; anything else
fails, listing the spaces. Where the list is empty or can't be read (no herdr-core document here, a machine that only
runs tasks, or one whose document lists no space of its own with a folder: launch.core_spaces leaves those out), the
value passes as before, unchecked.
"""

from .base import Fail
from .settings import bare


def local_spaces():
    """[{id, name, ...}] of this machine's spaces, or None when there are none to read (3.2 has no window to ask:
    every machine Shepherdr serves keeps at least its home space)."""
    from .launch import core_spaces
    try:
        spaces = core_spaces()
    except Fail:  # refused outside the real environment (base.guard)
        return None
    return spaces or None


def space_arg(value, spaces=None):
    """--space's value as the space id shepherdr-task keeps (bare); a Fail when it names no one space."""
    if not value:
        return value
    if "/" in value:  # "machine/id": another machine's space, whose list isn't here to check against
        return bare(value)
    spaces = local_spaces() if spaces is None else spaces
    if spaces is None:
        return bare(value)
    if any(bare(s["id"]) == bare(value) for s in spaces):
        return bare(value)
    named = [s for s in spaces if (s.get("name") or "") == value]
    if len(named) == 1:
        return bare(named[0]["id"])
    listed = ", ".join(f"{s.get('name') or '(no name)'} ({s['id']})" for s in spaces) or "none (this machine has no spaces)"
    if named:
        raise Fail(f"{len(named)} spaces are named {value!r}: pass the id of one. Spaces: {listed}")
    raise Fail(f"No space {value!r}. Pass a space's id or name: {listed}")
