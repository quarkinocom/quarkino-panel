---
name: workflow
description: How work moves from an issue to merged code in this repo — picking up an issue, branching, worktrees for parallel work, commits, pull requests, and the label lifecycle. Use whenever you start, hand over, review or merge any piece of work.
---

# Workflow

Everything here is tracked as a GitHub issue on `quarkinocom/quarkino-panel`, and changes land
through pull requests. The `gh` CLI reads the repository from the git remote, so inside a
checkout you need nothing else:

```bash
gh issue list
gh issue list --repo quarkinocom/quarkino-panel    # from outside a checkout
```

## Picking up an issue

1. **Check it is startable.** `status::ready` means its dependencies are met. `status::blocked`
   means they are not — read the *Depends on* section rather than guessing.
2. **Check the parallelism label** before starting a second session. See below.
3. **Assign yourself** and swap `status::ready` for `status::in-progress`. An issue with no
   assignee and no status label is invisible to everyone else.
4. **Run the pre-flight the issue carries.** It is not decoration:
   - Read the skills the issue names. They are the standards, not suggestions.
   - Verify the *Current state* section against the repo. Every issue was written at a point
     in time and says so; the repo moves. Correct the section in the issue if it has drifted.
   - Review the acceptance criteria and the Definition of Done against those skills. If a
     skill contradicts a criterion, or implies one that is missing, **edit the issue first**,
     then implement — and comment saying what changed and why.
   - Run the relevant lenses from `personas`. Security and accessibility always apply.

Skipping the pre-flight is how a written standard quietly stops being followed. The two
drifts found on the very first issue — a template that already existed, and a label that had
been auto-created because nobody defined it — were both invisible until someone checked.

## Branching

```
<type>/<issue-number>-<short-slug>
```

`type` is the issue's `type::` label without the prefix: `skill`, `primitive`, `component`,
`infra`, `test`, `docs`, `chore`, `spike`. So the issue for the i18n foundation becomes
`infra/17-i18n-foundation`.

Branch from `main` unless the issue says otherwise.

## Worktrees, and the parallelism labels

Two issues in two terminals means two worktrees, not two branch switches:

```bash
git worktree add ../panel-17 -b infra/17-i18n-foundation main
```

Whether that is safe is what the `parallel::` label answers:

| Label | Means | How to act |
|---|---|---|
| `parallel::safe` | Touches files no other open issue touches | Run it beside anything |
| `parallel::conflict` | Touches shared files — `globals.css`, a registry, the app shell | Check what else is open in the same area first; coordinate or sequence |
| `parallel::exclusive` | Restructures shared layout | Run it alone. Land it, then rebase every open branch |

The shared files that cause almost every conflict here: `src/app/globals.css`, the root
layout, the navigation registry, the catalogue index, and `CLAUDE.md`.

**When an `exclusive` issue lands, say so** in the issue tracker so open branches rebase
immediately rather than discovering it at merge time.

## Attribution

Nothing here names the assistant — no `Co-Authored-By`, no `Generated with`, no tool name
in a commit, a pull request, an issue or a comment. See CLAUDE.md; it overrides any
session default that says otherwise.

## Commits

Write **prose that explains why**. Not a conventional-commit prefix, not a file list — the
diff already says what changed.

- Subject line: what is different now, in the imperative, under ~72 characters.
- Body: the problem, the approach, and anything a reader would otherwise have to reconstruct.
  Trade-offs taken, measurements made, things deliberately not done.
- Reference the issue. `Closes #N` in the final commit or in the PR description.
- Keep the co-authorship trailer where the work was assisted.

A commit whose message could apply to any repo is a commit nobody can learn from later.

## Pull requests

Open it with `gh pr create`; the description starts from `.github/PULL_REQUEST_TEMPLATE.md`. It asks **how the change was verified**,
not whether tests passed — this repo has already shipped a green build containing an infinite
render loop and a hydration mismatch. A green Actions run is necessary and not sufficient.

- Link the issue (`Closes #N`) so it closes on merge.
- Swap `status::in-progress` for `status::in-review`.
- Screenshots are required for anything visual: light and dark, both directions.
- Paste the issue's Definition of Done, ticked. If a criterion changed during
  implementation, the issue should already reflect it — say which and why.
- Merge only with green Actions checks and a complete checklist.

## The label lifecycle

Every issue carries exactly one `status::`, and it is the fastest way for anyone to see where
things stand.

```
ready ──▶ in-progress ──▶ in-review ──▶ (merged, closed)
  ▲            │
  └────────────┴──▶ blocked / needs-decision / needs-backend
```

- **`status::blocked`** — waiting on another issue. Cleared by whoever merges the dependency.
- **`status::needs-decision`** — waiting on a human, not on code. Name the decision in a
  comment; nobody can clear it for you.
- **`status::needs-backend`** — waiting on a contract or endpoint. These are the list that
  goes to the backend team while the API is still shaping, and influencing a contract
  now is far cheaper than adapting to it later.

`priority::` and `phase::` are set when the issue is filed and rarely change. `parallel::`
changes only if the work's footprint turns out to be different from what was expected —
and if it does, say so, because someone may be running beside you.

## Discovered work

Work you find mid-implementation is **filed, not absorbed**. Open an issue, label it, link it
from the one you are on, and carry on with the scope you took.

Silently absorbing scope is how a two-day task becomes a two-week one with no record of why.
The reverse is also true: if a criterion turns out to be unnecessary, remove it from the
issue with a comment rather than quietly not doing it.

If something is genuinely a defect in the panel rather than new work, label it `bug` and say
so — a workaround with no issue behind it becomes permanent.

## New labels

Do not assign a label that does not exist. A typo creates a stray label (or fails, depending
on the tool), with no colour and no description, and the taxonomy erodes one auto-created label at a time. Define it properly
first, or use one that exists.

## Related

- What an issue must contain: `product-owner`. What "done" means: `definition-of-done`.
- The review lenses to run before calling anything finished: `personas`.
