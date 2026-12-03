# This fork

Our pinned Shepherdr: upstream ([eliasstravik/shepherdr](https://github.com/eliasstravik/shepherdr)) at one release tag,
plus a small set of our own commits. They add **proxy mode**: the web app reached through our own reverse proxy (Caddy
on a home server, over the home LAN and WireGuard) instead of Tailscale, with each device paired once
([docs/web-proxy.md](docs/web-proxy.md)); **live tasks in the list**: under each space in the web app's list, what its
Tasks panel shows under Needs you and Working, then its Queued tasks (never To do, Scheduled or Done), a tap opening the
task; **`--space` by name**: shepherdr-task keeps a space's id when given its name, checked against Shepherdr's live
list of spaces (not the Herdr window's stale copy); and **the web terminal's select, copy and icons**: a mouse drag
selects a terminal's text, Cmd+C or Ctrl+Shift+C copies it (plain Ctrl+C stays the interrupt), and a Nerd Font prompt's
icons draw instead of empty boxes (upstream issue 1705 for the first). Everything else is upstream's.

pin: v3.2.29

## Branches and tags

- `main` is the pinned branch: upstream's history up to the pin, merged in, with our commits on top. It is never
  rebased or force-pushed.
- A sync merges a newer upstream tag into a `sync/<tag>` branch, which comes into `main` by a pull request merged with
  **"Create a merge commit"** only. A squash or rebase merge would cut upstream's history out of `main`, and every later
  sync would conflict on everything.
- After each merge into `main`, tag it `fork/<tag>-<n>` (`fork/v3.1.37-1`, then `-2` for our next change on the same
  pin) and push the tag: that is the version the machines install.
- What is ours: `git log --no-merges --oneline <pin>..main`, and as one diff `git diff <pin> main`.

## Our commits on the pin

Refreshed by `scripts/fork/sync.sh` on each sync, or by `scripts/fork/sync.sh --list` after a change of ours, committed
on its own (a commit that touches only FORK.md is not listed). `scripts/fork/check.sh` fails when the list is out of date.

<!-- commits:start -->
- 6468a0d4 Review round 5: "null" refused with a machine too; the docstring says it is refused everywhere
- 935bc5f5 Review round 4: "null" refused whatever list is here; the Serve from check reads a document that is no object as none
- a9b6f15c Review round 3: an ambiguous name or "null" is still refused with only the old copy; one helper reads a document's list; docstrings say when --space passes unchecked
- fd88c27b Review round 2: with only the window's old copy here (a linked machine without a Serve from record), a miss passes unchecked; tests for a former host and a missing core.json
- 70061c38 Review round 1: a machine another one serves passes --space unchecked (its own copy is stale); odd document shapes read as no list; tests for a 3.1 document and Home
- 1c524b3f shepherdr-task: the space list from Shepherdr's live list (the shared document's "shepherdr" spaces), not the Herdr window's stale copy; --space takes spaces made since
- c77c3195 Review round 4: Ctrl+Shift+C with nothing selected never becomes the shell's Ctrl+C; a drag whose release was lost still hands the keys to the box
- 1bcb088d Review round 3: a drag needs the button still held; the CSS says where powerline arrows and older Safari fall short
- 846ec893 Review round 2: the icon font only from the bundled file (the 60% is for its size); a note on xterm's width cache for the next sync
- 5e1c8d4b Terminal icons one cell wide: the symbols font's em-wide glyphs scaled to the terminal font's cell (size-adjust 60%)
- 3443d3cf Review round 1: xterm measures the icons again once their font arrives; a drag whose click never came doesn't swallow the next click
- 464fbc9c Web terminal: a mouse drag selects, Cmd+C (Ctrl+Shift+C) copies, and a Nerd Font prompt's icons draw (Symbols Nerd Font for the private use areas)
- a52f0721 known-failures-Darwin.txt: the installer's halfway-update test under its real name (a [darwin] subTest on the pure tag, which the old parser garbled)
- c9422943 Review round 2: check.sh keeps subTest failures (their name, then (i=2) or [msg]); the share target passes as a proxied request; sidebar rows dim by their own task's machine as the panel's
- 18a361ca Review round 1: the sidebar takes the Tasks panel's own groups (stopped, alerting, accepting, a task in its folder), dims for an unreachable machine, no drop line on task rows; the share target through the proxy; docs on the keyed reads' limits; check.sh reads only unittest's own FAIL lines
- 8e8062c8 known-failures-Darwin.txt remade on the pure v3.2.29 tag; the demo checks go through the known list too
- f9812d7c Fork tests on 3.2: the installer's share_items; FORK.md and sync.sh's old repo name allowed by test_repo's old-names rule; check.sh finds a Mac's Chrome for the demo checks
- a5839214 docs/web-proxy.md: artifact page files let in by their key; Open as page stays tailnet-only
- 64d84786 Proxy mode tests for 3.2's gate rules (glance/chat as writes, screen/desktop sockets, keyed artifact page files); check.sh follows 3.2's CI steps
- 77affcb4 Sidebar live tasks in the web app: under each space, its tasks that need you, work or wait
- 9cb5d6e1 Review round 2: the tasks-folder watch is armed before every read, so a change during a read isn't lost
- e047f6a7 Review round 1: a window with no spaces takes no --space value; a failed tasks-folder watch reads the lists again
- 3cf757c9 herdr-task --space: a space's name becomes its id; one no space has fails, listing the spaces
- 69f61105 Spaces sidebar: each space's live tasks under it (working, needs you, waiting), a click opening the task
- e1ce2093 Proxy mode: second-review fixes (link and push follow the listener, which retries; every-interface in any spelling; voided-codes log count; check.sh keeps FORK.md's commit list current)
- 38c0cc64 check.sh: read unittest failures in both name formats (Python 3.9's has no method name)
- 49b63172 Proxy mode: review fixes (wrong-try count restarts after voiding, same-site fetches refused, CLI flags need values, names cleaned in the log)
- 64b52e99 sync.sh: write FORK.md's commit list from a file (macOS awk), add --list; FORK.md lists our commits
- b9406b2d scripts/fork: the check (upstream CI's steps, here), the sync script, CI's Bun, and the tests known to fail on the pure tag on macOS
- 154492da FORK.md: this fork's pin (v3.1.37), its branches and its sync checklist; the board's config for it
- 8195ad32 Proxy mode: docs/web-proxy.md
- a2bec01e Proxy mode: shepherdr web proxy|pair|devices|revoke (service/proxy-cli.ts) and its tests
- 16a65084 Proxy mode: hook it into main.ts (one-line hunks) with an end-to-end test
- a59a263c Proxy mode: a second listener for a trusted reverse proxy, behind device pairing (service/proxy.ts)
- a88a5b53 Proxy mode: paired devices with one-time codes and hashed cookies (service/devices.ts)
<!-- commits:end -->

## What we change, and where

New files, ours alone: `service/devices.ts`, `service/proxy.ts`, `service/proxy-pages.ts`, `service/proxy-cli.ts`, their
tests (`service/*.test.ts`, `test/test_fork_proxy.py`), `docs/web-proxy.md`, `scripts/fork/`, this file,
`.herdr-projects.json`; the list's live tasks: the web plugin `web/plugins/sidebar-tasks/` (`client.tsx`: which tasks,
the rows, the tap; its CSS and test); `--space` by name and the space list it checks:
`mods/tasks/bin/shepherdr_task/fork_spaces.py` (`doc_spaces`: Shepherdr's live list, the shared document's `shepherdr`
spaces, the window's old `herdr-app` copy only when that is absent, where a miss passes unchecked; on a machine Serve
from's record says another serves, unchecked), `test/test_fork_space_arg.py` and `test/test_fork_core_spaces.py`; the
terminal's select, copy and icons: `web/plugins/terminal/fork-select.ts` (the drag, the copy keys, the icon font's
name), its test, `fork-select.css` (the font, only for Unicode's private use areas) and `fork-symbols.woff2` with
`fork-symbols-LICENSE.txt` (Nerd Fonts' symbols-only font, MIT, the one the Herdr window bundles). Edits to upstream's
files are kept to one-line hunks, so a sync rarely conflicts:

- `service/auth.ts`: `Pass.via` may be `"proxy"`.
- `service/main.ts`: the import; `ownLink` prefers the proxy link; push's subject (`pushOrigin`); "Tailscale isn't
  running here" not said with proxy mode on; `deviceFrom` for a proxied device; `Bun.serve(withProxy({…}))`; the two
  web-visitor checks also `proxied(req)`; `proxyPass(req) ?? gate(…)`; `/api/proxy/*` handed to `proxyApi`.
- `bin/shepherdr`: `shepherdr web proxy|pair|devices|revoke` run `service/proxy-cli.ts`; their lines in the usage.
- `package.json`: a `check` script (`npm run check` runs `scripts/fork/check.sh`).
- `web/plugins.json`: `sidebar-tasks` in the list of plugins.
- `web/src/kernel.ts`: the `views.spaceTasks` view (one line in `Registry`).
- `web/src/list.tsx`: the space row (`SpaceRow`) returns a fragment and draws `views.spaceTasks` after its row (three
  lines).
- `mods/tasks/bin/shepherdr_task/commands.py`: the `fork_spaces` import; `space_arg(args.space)` for `bare(args.space)`
  in add, start, resume, switch, edit's move and the restart helper (six lines).
- `mods/tasks/bin/shepherdr_task/launch.py`: `core_spaces` reads the spaces through `fork_spaces.doc_spaces` (one line).
- `mods/tasks/bin/shepherdr_task/automations.py`: the `fork_spaces` import; `space_arg(args.space)` in `auto --space`.
- `web/plugins/terminal/client.tsx`: the `fork-select` import; `MONO` ends with the icon font; the link layer is made
  as `withSelect(linkLayer(…), term, cap.current)` (three lines).

`service/proxy.ts` follows upstream's `gate()` (`service/auth.ts`) and the paths `service/main.ts` serves: on a sync, read
upstream's changes to both and keep the proxy's own rules in step (its sockets, the GETs checked as writes, what passes
cross-site). 3.2 added the screen and desktop sockets, the glance feed and the chat's GETs as writes, an artifact
page's keyed files, and the share target (`POST /share`).

## The check

`scripts/fork/check.sh` (also `npm run check`) runs the steps of upstream's GitHub check here: the helpers' SHEP block, the
JavaScript and JSON parse, `tsc`, `bun test service core web`, the web build, the built demo's checks in headless Chrome
(tap sizes, scrolling, dictation), the shell scripts, `python3 -m unittest discover -s test`, and the installer into a
throwaway root (dry run, install, doctor, uninstall). It uses CI's Bun version, fetching it into `$TMPDIR` when the one here is another.

Some upstream tests fail on a Mac on the pinned tag itself (CI runs on Linux). They are listed in
`scripts/fork/known-failures-Darwin.txt`, found by running the check on the pure tag; the check names them and fails
only on a failure that isn't listed. Make the list again on each sync: run the check on the pure new tag (a `git
archive` of it with `scripts/fork/` copied in) and keep only what fails there.

## Taking a newer upstream release (the checklist)

1. `scripts/fork/sync.sh <tag> --dry-run`: says whether it merges cleanly, which of our files upstream changed since
   the pin, and the conflicting files (exit 1). Nothing is changed.
2. Read upstream's `CHANGELOG.md` between the pin and the tag for anything about the service's auth (`service/auth.ts`,
   `peer.ts`, `tailscale.ts`), how `service/main.ts` serves, push alerts, or Serve from. Proxy mode may need to follow.
3. `scripts/fork/sync.sh <tag>`: the real run, on a new branch `sync/<tag>` from `main`.
4. On a conflict, keep upstream's code and put our one-line hunks back where the same logic now is (the list above);
   don't restructure upstream's code. `git commit`, then update FORK.md's `pin:` line and commit list by hand
   (`git log --no-merges --format='- %h %s' <tag>..HEAD`), and run `scripts/fork/check.sh`.
5. Read the interdiff it prints (our delta before and after): only moved lines should differ.
6. Remake `scripts/fork/known-failures-Darwin.txt` for the new tag if the check names a new failure that also fails on
   the pure tag (see The check). A failure that doesn't fail on the pure tag is ours to fix.
7. `scripts/fork/check.sh` passes on `sync/<tag>`.
8. Push `sync/<tag>` and open a pull request `Sync to upstream <tag>` into `main`. GitHub's Check workflow runs on it.
9. Review: someone who did not do the sync reads the interdiff, the proxy tests (`service/proxy*.test.ts`,
   `service/devices.test.ts`, `service/auth.test.ts`) and the check's output.
10. Merge with "Create a merge commit". Tag `main` `fork/<tag>-1` and push the tag.
11. Install on the machines (`./install.sh` from a checkout of the tag): a separate, live step.

## Upstream

We may propose a trusted reverse proxy mode with device pairing upstream, so this patch can one day go away. Nothing is
opened upstream without the owner's yes.
