#!/usr/bin/env bash
# This fork's whole check (FORK.md): the steps of upstream's GitHub check (.github/workflows/check.yml), run here.
#   scripts/fork/check.sh [--all | --since <commit>]   (npm run check runs it; it always runs everything: the options
#                                                      are the board's and change nothing)
# - Bun: the version CI pins. When the one on the PATH is another (an older Bun can't read the lockfile), that version
#   is fetched once from Bun's GitHub releases, checked against their SHA-256 list, into $TMPDIR/shepherdr-fork-bun.
# - Tests that already fail on the pinned upstream tag on this kind of machine (scripts/fork/known-failures-<OS>.txt)
#   are reported, not counted: upstream's CI runs on Linux, and some of its tests need Linux. Any other failure fails.
# - The installer runs into a throwaway root and a throwaway HOME under $TMPDIR, removed at the end.
set -u
cd "$(dirname "$0")/../.." || exit 2
ROOT=$(pwd)
TMP=${TMPDIR:-/tmp}
work=$(mktemp -d "$TMP/fork-check.XXXXXX") || exit 2
trap 'rm -rf "$work"' EXIT
failed=""
step() { printf '\n== %s\n' "$1"; }
bad() { echo "FAILED: $1"; failed="$failed
  $1"; }

# --- Bun at CI's version (scripts/fork/bun.sh) ----------------------------------------------------------------------
BUN=$(bash scripts/fork/bun.sh) || exit 2
PATH="$(dirname "$BUN"):$PATH"
export PATH
echo "Bun $(bun --version) ($BUN)"

known="scripts/fork/known-failures-$(uname -s).txt"
grep -v '^#' "$known" 2>/dev/null | sed '/^$/d' > "$work/known"
# judge <suite> <file of failed test names>: each one said as known or new; a new one (or a failure with no name
# found) fails the check
judge() {
  if [ ! -s "$2" ]; then bad "$1 (failed, no test named: read the log above)"; return; fi
  newer=""
  while IFS= read -r t; do
    if grep -qxF -e "$t" "$work/known"; then echo "  known (fails on the pinned tag here too): $t"
    else echo "  NEW: $t"; newer="$newer
    $t"; fi
  done < "$2"
  [ -z "$newer" ] || bad "$1:$newer"
}

step "FORK.md lists our commits"
pin=$(sed -n 's/^pin: *\(v[^ ]*\) *$/\1/p' FORK.md 2>/dev/null | head -1)
if [ -n "$pin" ] && git rev-parse -q --verify "refs/tags/$pin^{commit}" > /dev/null 2>&1; then
  want=$(git log --no-merges --format='- %h %s' "$pin..HEAD" -- . ':(exclude)FORK.md')
  have=$(sed -n '/<!-- commits:start -->/,/<!-- commits:end -->/p' FORK.md | sed '1d;$d')
  if [ "$want" = "$have" ]; then echo "up to date ($(printf '%s\n' "$want" | grep -c .) commits on $pin)"
  else bad "FORK.md's list of our commits is out of date: scripts/fork/sync.sh --list, then commit FORK.md on its own"; fi
else
  echo "no git history or pin tag here: not compared"
fi

step "the helpers carry layout.py's paths (the SHEP block)"
python3 bin/sync-shared --check || bad "sync-shared"

step "JavaScript parses (the shared core, the Herdr button)"
js=0
for f in core/*.js $(find herdr -name 'main.js'); do node --input-type=module --check < "$f" || { echo "doesn't parse: $f"; js=1; }; done
[ $js = 0 ] || bad "JavaScript parses"

step "JSON parses"
for f in package.json tsconfig.json web/plugins.json lib/addons.json $(find herdr -name '*.json'); do
  python3 -m json.tool "$f" > /dev/null || bad "JSON $f"
done

step "service, shared core and web app (types, tests, build)"
bun install --frozen-lockfile || bad "bun install --frozen-lockfile"
bun web/build-plugins.ts || bad "build-plugins"
bunx tsc --noEmit -p . || bad "tsc"
bun test service core web > "$work/bun.log" 2>&1
rc=$?
tail -5 "$work/bun.log"
if [ $rc != 0 ]; then
  sed -n 's/^(fail) //p' "$work/bun.log" | sed 's/ \[[0-9.]*m*s\]$//' | sort -u > "$work/bun.fail"
  judge "bun test" "$work/bun.fail"
fi
bun run build > "$work/build.log" 2>&1 || { tail -20 "$work/build.log"; bad "bun run build"; }

step "the built demo in headless Chrome (taps big enough, newest line in view, dictation and the call in the box)"
# CI's runner has Chrome on /usr/bin; a Mac has it as an app (Playwright runs it on a throwaway profile)
mac_chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[ -n "${CHROME:-}" ] || [ ! -x "$mac_chrome" ] || export CHROME="$mac_chrome"
for c in tap-check scroll-check dict-check; do
  if bun "web/demo/$c.ts" > "$work/$c.log" 2>&1; then echo "$c: ok"
  else tail -20 "$work/$c.log"; echo "web/demo/$c.ts" > "$work/$c.fail"; judge "web/demo/$c.ts" "$work/$c.fail"; fi
done

step "shell scripts parse"
for f in install.sh bin/shepherdr-browser bin/shepherdr-desktop hooks/*.sh $(ls service/restart.sh 2>/dev/null) scripts/fork/*.sh; do
  bash -n "$f" || bad "bash -n $f"
  case "$(head -1 "$f")" in *bash*) ;; *) sh -n "$f" || bad "sh -n $f" ;; esac
done

step "tests (repo rules, installer, shepherdr-task, this fork's)"
python3 -m unittest discover -s test > "$work/py.log" 2>&1
rc=$?
tail -3 "$work/py.log"
if [ $rc != 0 ]; then
  # "FAIL: test_x (module.Class.test_x)" (Python 3.11+) or "FAIL: test_x (module.Class)" (older): module.Class.test_x
  # (only unittest's own lines: the parenthesised name, then at most a subTest's "(i=2)" or "[msg]"; a test may print a
  # "FAIL: …" line of its own)
  grep -E '^(FAIL|ERROR): [^ ]+ \([^ ()]+\)( [[(].*)?$' "$work/py.log" | sed -E 's/^(FAIL|ERROR): ([^ ]+) \(([^ ()]+)\).*$/\2 \3/' \
    | awk '{ n = length($1); if (substr($2, length($2) - n) == "." $1) print $2; else print $2 "." $1 }' | sort -u > "$work/py.fail"
  judge "unittest" "$work/py.fail"
fi

step "installer into a brand-new throwaway home (dry run, install, doctor, uninstall)"
mkdir -p "$work/home"
root="$work/root"
{ HOME="$work/home" ./install.sh --root "$root" --dry-run --yes > "$work/inst.log" 2>&1 &&
  HOME="$work/home" ./install.sh --root "$root" --yes >> "$work/inst.log" 2>&1 &&
  HOME="$work/home" python3 bin/shepherdr doctor --root "$root" >> "$work/inst.log" 2>&1 &&
  HOME="$work/home" python3 bin/shepherdr uninstall --root "$root" >> "$work/inst.log" 2>&1; } \
  && echo "install: ok" || { tail -20 "$work/inst.log"; bad "install"; }

if [ -n "$failed" ]; then printf '\nThe check failed:%s\n' "$failed"; exit 1; fi
printf '\nThe check passed.\n'
