# Format of a Reference skill

```text
plugins/references-${domain}/skills/${topic}/
  SKILL.md
  references/*.md
  SOURCES.md
  DECISIONS.md
  HISTORY.md
```

`pnpm validate` enforces the mechanical rules below; the `skill-auditor` judges cohesion and coupling.

## SKILL.md

```markdown
---
name: ${topic}
description: ${what the library covers}. Read by path through consult-reference.
disable-model-invocation: true
metadata:
  kind: reference
---

${One sentence on the scope.}

## Index

- [Usage guide](references/usage.md): load when ${situation}.
- [Antipatterns](references/antipatterns/index.md): load when ${situation}.

Also: [SOURCES.md](SOURCES.md), [DECISIONS.md](DECISIONS.md), [HISTORY.md](HISTORY.md).
```

- Every file under `references/` is listed with a hint of at least three words saying when to load it.
- A split topic is listed once, through its `index.md`.

## references/

- Your own synthesis with citations `[${source-id} ${section}]`; quotes are one or two sentences at most.
- One topic per document, so a reader loads only what the question needs.
- At most 300 lines. From 301 to 500 is a warning, above 500 is an error. A longer topic becomes `references/${topic}/` with an `index.md` that lists each part and when to read it.
- Link to another document only when it helps, and say when, in a short phrase after the link, such as "read when the skill ships a hook". Avoid cycles and duplicated content; link instead of repeating.

## SOURCES.md

One table, used and ignored together.

```markdown
| Id    | Title    | Location       | Status  | Hash or fetched | Why                    |
| ----- | -------- | -------------- | ------- | --------------- | ---------------------- |
| ${id} | ${title} | ${URL or book} | used    | ${sha256, date} | ${what it contributes} |
| ${id} | ${title} | ${URL}         | ignored | ${date}         | ${reason}              |
```

Ignored Sources keep their reason so the next run does not rediscover them.

## DECISIONS.md

One entry per conflict, newest last.

```markdown
## D${n}: ${short title}

- Date: ${YYYY-MM-DD}
- Conflict: ${positions, with Source ids or files}
- Options: ${list}
- Chosen: ${option}
- Why: ${reason}
- Scope: ${this skill | all Reference skills}
```

## HISTORY.md

One entry per run, newest first. Never call this file `CHANGELOG.md`.

```markdown
## ${YYYY-MM-DD}: ${create | update}

- Sources: ${ids added, changed or ignored}
- Documents: ${added, updated, merged, removed}
- Decisions: ${D numbers}
```
