# Gate fixtures

Two directories the enforcement scripts are pointed at with `--root`, so each
rule is proved against source it has never seen: `bad/` must fail every scanner,
`good/` must pass every one of them.

The `good/` half is the half that matters. Two of this repo's four gate defects
were false positives — a message key called `right-click-here`, and the return
type `=> Promise<Option[]>` — and a rule that cries wolf is a rule people
switch off. Every one of those cases is in `good/` now.

These files are never rendered and never imported. They exist to be read by a
regular expression.
