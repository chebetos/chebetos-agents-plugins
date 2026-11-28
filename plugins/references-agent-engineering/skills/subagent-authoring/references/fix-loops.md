# Handling reports and fix loops

Purpose: a status contract, a bounded fix loop and a ledger for a controller that runs implementer and reviewer subagents.

Use a fixed status contract so the controller reacts mechanically [superpowers-subagents references/handling-reports.md]:

| Status             | Controller response                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| DONE               | Send to review                                                                                  |
| DONE_WITH_CONCERNS | Address correctness concerns before review                                                      |
| NEEDS_CONTEXT      | Supply the context and re-dispatch                                                              |
| BLOCKED            | Add context, use a stronger model, split the task, or rule on a plan fix; never retry unchanged |

Source for the table: [superpowers-subagents subagent-driven-development/Task Loop 2; references/handling-reports.md].

Fix loop, from the superpowers Source (the thresholds are heuristics, opinion):

1. Resume the original implementer for rounds one to three, then use a fresh implementer on a more capable model for rounds four and five [superpowers-subagents references/fix-loop.md].
2. Each round gets a scoped re-review limited to the fix diff, verdicting every finding ADDRESSED or NOT ADDRESSED [superpowers-subagents references/fix-loop.md].
3. Cap the loop at five rounds; then the controller adjudicates and parks or rules. A loop that survives three resumes suggests the implementer cannot see its own problem [superpowers-subagents references/fix-loop.md].
4. Do not skip the re-review after a small fix, do not run past the cap, and do not fix findings in the controller session [superpowers-subagents references/fix-loop.md; subagent-driven-development/Common Rationalizations].
5. The final whole-branch review uses the most capable model, followed by at most one fix subagent for the full list and one scoped re-review. Per-finding fixer agents cost far more [superpowers-subagents references/final-review.md].

Autonomy caveat (conflict C9, rule): the Source says to run continuously and rule instead of asking. The user's instructions win. Record rulings and surface them, stop and ask on a risky assumption, and always confirm destructive steps; never push [superpowers-subagents subagent-driven-development/intro]. See Decision D7.

Keep a git-ignored ledger of the plan, because conversation memory does not survive compaction; on resume, trust the ledger and git log over recollection [superpowers-subagents subagent-driven-development/Setup; references/resuming.md]. Do not use `git clean -fdx`, which destroys the ledger [superpowers-subagents subagent-driven-development/Setup].
