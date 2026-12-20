#!/usr/bin/env bash
# One browser suite on this machine at a time.
#
#   one-at-a-time.sh <command…>
#
# Five sessions in five worktrees is the arrangement this repository is built
# around, and the browser suites are the one part of it that does not share.
# Playwright's default worker count is `cpus / 2` — ten here — so five sessions
# reaching their gates together ask for **fifty** browser workers on twenty
# cores. Measured while that was happening:
#
#   | suite   | alone  | five sessions overlapping |
#   |---------|--------|---------------------------|
#   | a11y    | 2.3 m  | 10.6 m, and two entries time out |
#   | visual  | 0.9 m  | 2.2 m, six or seven failures, a different set each run |
#
# The failures are the cost, not the minutes. A gate that names a component the
# branch never touched has to be re-run and triaged, and the real danger is the
# other direction — this project has already closed an issue too broadly by
# reading a genuine race as contention.
#
# Serialising is close to free in wall clock: a whole wave's browser suites are
# about 22 minutes of exclusive machine time, against an a11y run alone taking
# 10.6 under load. What it buys is that every number is a measurement.
#
# The lock is advisory and machine-wide rather than per-checkout, because the
# contention is for the machine. `flock` releases it when the process exits,
# including on a kill, so a session that dies does not strand the queue.
set -uo pipefail
LOCK=${GATE_LOCK:-/tmp/quarkino-panel.gate.lock}
touch "$LOCK" 2>/dev/null || { echo "cannot create $LOCK — running unlocked" >&2; exec "$@"; }

# `9<>` rather than `9>`: the latter truncates on open, so the second caller
# erased the holder line before it could read it — the message then said
# "waiting" without saying for whom, which is the one thing it is for.
exec 9<>"$LOCK"
if ! flock -n 9; then
  holder=$(cat "$LOCK" 2>/dev/null)
  echo "another browser suite is running on this machine${holder:+ (}${holder}${holder:+)} — waiting." >&2
  echo "This is deliberate: a suite measured under contention is not a measurement." >&2
  flock 9
fi
echo "$$ $(basename "$PWD") $*" > "$LOCK"

"$@"
status=$?
: > "$LOCK"
exit $status
