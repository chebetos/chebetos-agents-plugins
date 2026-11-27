# Overlaps and conflicts

Compare before you write. Each finding is one of three kinds.

| Kind          | Meaning                                               | Default handling                             |
| ------------- | ----------------------------------------------------- | -------------------------------------------- |
| Redundancy    | Two places say the same thing                         | Keep one, link from the other; ask if unsure |
| Inconsistency | Two places describe the same thing in different terms | Pick one term; ask the user                  |
| Conflict      | Two places recommend opposite things                  | Always ask the user                          |

## Where to compare

1. The Digests against each other.
2. The Digests against the existing skill (update runs).
3. The other Reference skills, found with `list-references`. Scope is broad: a conflict with another domain counts.
4. The user's `CLAUDE.md` and the project's `CLAUDE.md` and `AGENTS.md`. Those instructions win by default.

## How to ask

One conflict per question, with:

- the two or more positions and where each comes from (Source id and section, or file and line);
- your recommended answer and why;
- the scope the answer would have (this skill only, or all Reference skills).

Use the answer to decide what goes into the documents. Do not keep a position the user rejected, but do keep it in `DECISIONS.md` so the next run does not ask again.

## Record

Append each answer to `DECISIONS.md` using the template in [format.md](format.md); read it when you write the entry. A recorded Decision that covers the same conflict is applied without asking again, unless a new Source changes the facts.

## Do not

- Do not average two positions into a vague middle.
- Do not resolve a conflict silently because one Source seems more authoritative.
- Do not drop a Source because it conflicts; record it as used and note the Decision.
