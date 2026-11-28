# Testing and iterating on skills

Read this when verifying a new or changed skill, choosing how much testing a skill needs, or tuning triggering.

## Contents

- Verification tiers by skill kind (decision D3)
- Baselines and evals
- Discipline skills: pressure tests
- Technique and pattern skills
- Retrieval questions for Reference skills
- Triggering tests
- Iterating
- Tooling

## Verification tiers by skill kind (decision D3)

| Skill kind                                                               | Required verification                                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Discipline (rules to follow under pressure) and technique (how-to steps) | A baseline test first: run the task without the skill, record the failure, then write the skill |
| Reference (this library's `kind: reference`)                             | `pnpm validate`, and at release three retrieval questions answered through `consult-reference`  |

Why tiered: the superpowers Source demands a failing baseline before any skill ("Iron Law") yet exempts reference skills from micro-tests, which its own digest calls a contradiction. [superpowers-writing-skills Iron Law; Testing All Skill Types; Doubts] The Iron Law is one Source's position, not a rule of this library. Tiering keeps the cost of updating a Reference skill low while still checking that it can be consulted (D3).

Claims in the Sources that "untested skills always have issues" are opinion without data. [superpowers-writing-skills Common Rationalizations for Skipping Testing]

## Baselines and evals

- Write evaluations before extensive documentation: find gaps by running representative tasks without the skill, build scenarios (Anthropic says at least three, without justification), measure the baseline, write the minimum, iterate. [anthropic-best-practices Build evaluations first]
- Run realistic prompts in fresh sessions with and without the skill and compare; authoring context masks gaps in the instructions. [cc-skills Evaluate and iterate on a skill]
- skill-creator's loop: draft, write 2 to 3 test prompts, run with-skill and baseline together, review qualitatively and quantitatively, rewrite, repeat, then widen the set. [skill-creator SKILL.md intro]
  - The baseline is `without_skill` for a new skill and an `old_skill` snapshot for an improvement. [skill-creator SKILL.md Running and evaluating test cases]
  - Start both runs in the same turn so they finish together. [skill-creator SKILL.md Step 1]
  - Prompts live in `evals/evals.json`, results in a sibling `iteration-N` workspace. [skill-creator SKILL.md Test Cases]
  - Assertions must be objectively verifiable and discriminating: an assertion that passes whatever the skill does tests nothing. Leave subjective skills (style, design) to qualitative review. [skill-creator SKILL.md Step 2; references/schemas.md benchmark.json notes]
  - Read run transcripts, not only outputs, to find instructions that waste time. [skill-creator SKILL.md How to think about improvements 2]
- If the user says to skip evals, informal iteration is acceptable. [skill-creator SKILL.md intro]
- Test with every model you plan to use: a smaller model may need more guidance, a larger one may over-explain. [anthropic-best-practices Test with all models] (Model names age; the principle holds.)
- Two-instance loop: one Claude designs and refines the skill, another uses it on real tasks, and observations go back. [anthropic-best-practices Develop Skills iteratively with Claude]

Internal inconsistencies in the skill-creator schemas (`assertions` versus `expectations`, `old_skill` versus the allowed configurations) mean its JSON field names must be copied from its own schema file, not guessed. [skill-creator Doubts]

## Discipline skills: pressure tests

Applies when the skill exists to make the agent follow a rule it is tempted to skip. [superpowers-writing-skills Testing All Skill Types]

1. Baseline (red): run a scenario with a subagent without the skill and record the rationalizations verbatim. [superpowers-writing-skills RED-GREEN-REFACTOR for Skills]
2. Write the minimum skill addressing those failures (green).
3. Close new loopholes found in re-runs (refactor).

Good scenarios combine three or more pressures (time, sunk cost, authority, economic, exhaustion, social, pragmatic), offer concrete A/B/C options with real paths, ask "what do you do" and leave no easy out. [superpowers-writing-skills references/testing-skills-with-subagents.md Writing Pressure Scenarios]

Weak tests: a single pressure, academic questions, vague counters ("don't cheat"), stopping after the first pass. [superpowers-writing-skills references/testing-skills-with-subagents.md Common Mistakes]

Match the form to the failure: a rule broken under pressure gets a prohibition with a rationalization table and red flags; a wrong output shape gets a positive recipe; an omitted element gets a required slot in a template; condition-dependent behaviour gets a conditional on an observable predicate. [superpowers-writing-skills Match the Form to the Failure] The reported effect sizes come from the author's own tests with no data. [superpowers-writing-skills Doubts]

Micro-tests of wording: one fresh-context sample per call, a no-guidance control (if the control does not fail, write nothing), five or more repetitions per variant, and treat variance across repetitions as a metric. [superpowers-writing-skills Micro-Test Wording Before Full Scenarios]

When a subagent still violates the rule, ask how the skill could have been clearer; the answer separates "ignored it", "should have said X" and "missed section Y". [superpowers-writing-skills references/testing-skills-with-subagents.md Meta-Testing]

## Technique and pattern skills

- Technique: application scenarios, variation scenarios and missing-information scenarios. [superpowers-writing-skills Testing All Skill Types]
- Pattern: recognition, application and counter-example scenarios. [superpowers-writing-skills Testing All Skill Types]
- Observe how the agent navigates: unexpected read order, links it misses, repeated reads of one file (move it into `SKILL.md`), files never read (remove or signal better). [anthropic-best-practices Observe how Claude navigates Skills]

## Retrieval questions for Reference skills

Reference skills are tested by retrieval, application and gap tests. [superpowers-writing-skills Testing All Skill Types] Under D3 the release check is three retrieval questions through `consult-reference`:

1. Pick three facts a user would plausibly ask, each from a different document. Write the expected answer and its source id before asking.
2. Ask each in a fresh context with only the Reference skill available, through `consult-reference`.
3. Pass when the answer is correct, comes from the right document without loading unrelated ones, and cites the right source.

Fail handling: if the wrong document loads, fix the "load when" hint in `SKILL.md`; if the right document loads but the answer is missing, add the fact or move it nearer the top; if it is present but the agent missed it, improve headings or the table of contents. A gap test (a question the Reference should not answer) checks that the agent says it is not covered instead of inventing. Opinion: choose questions whose answers are numbers, names or rules, which are easy to grade.

## Triggering tests

Test triggering separately from quality. [cc-skills Evaluate and iterate on a skill]

- Build about 20 realistic queries (paths, backstory, casual phrasing), 8 to 10 that should trigger and 8 to 10 near-misses that should not. Review them by hand. [skill-creator SKILL.md Description Optimization Step 1]
- Hold out a test set (a 60/40 split, three runs per query, up to five iterations) and pick the description by held-out score, using the same model as the real session. [skill-creator SKILL.md Description Optimization; Step 3]
- Make trigger queries substantive; trivial one-step tasks may not trigger any skill. [skill-creator SKILL.md How skill triggering works]
- In a plugin, load it locally with `--plugin-dir` and ask questions that should trigger the skill. [plugin-dev-skill-development Testing in Plugins]

## Iterating

- Generalize from feedback; avoid fiddly changes that overfit the few test examples. [skill-creator SKILL.md How to think about improvements 1]
- If Claude ignores a rule that is present, make it more prominent before adding words. [anthropic-best-practices Develop Skills iteratively]
- Draft, then re-read with fresh eyes. [skill-creator SKILL.md Writing Style]
- Verify one skill before starting the next; do not batch. [superpowers-writing-skills STOP: Before Moving to Next Skill]
- Move long sections out, add examples or scripts, add edge cases, strengthen triggers, retest. [plugin-dev-skill-development Step 6]
- Fix the order: if a step is rushed, sharpen its completion criterion first; split to hide later steps only if the rush is observed and the criterion stays fuzzy. [writing-great-skills GLOSSARY Premature Completion]
- Hand the human's feedback priority over your own reading of outputs. [skill-creator SKILL.md Cowork-Specific Instructions]

## Tooling

- `claude plugin eval` runs eval suites for plugin skills and can gate CI; the skill-creator plugin adds grading, benchmarks, blind A/B comparison and description tuning. [cc-skills Evaluate and iterate on a skill]
- Version-gated: `claude plugin validate` finding unparseable frontmatter needs Claude Code v2.1.233 or later; `/skill-doctor` needs v2.1.252 or later. [cc-skills Skill not triggering; Find unused skills]
- Anthropic says there is no built-in evals runner; its evaluation JSON (`skills`, `query`, `files`, `expected_behavior`) is a shape to follow. [anthropic-best-practices Build evaluations first]
- The skill-creator grader, comparator and analyzer prompts are not digested here (see SOURCES.md).
