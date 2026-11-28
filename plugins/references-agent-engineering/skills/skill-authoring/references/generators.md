# Generating skills from documentation

Purpose: what to borrow from, and discount in, tools that turn scraped documentation into skills.

Skill Seekers scrapes docs, categorizes them into topics, has an AI write `SKILL.md`, then packages for many agent targets. [skill-seekers How it works] It is a vendor README, not an authoring standard; treat it as a tool description. [skill-seekers Coverage]

Useful, as practices to borrow:

- Check for `llms.txt` before scraping documentation. [skill-seekers Documentation scraping]
- Split the output into a short `SKILL.md` plus reference files, not one blob. [skill-seekers What you get]
- Offer an optional search index so the agent finds `file#anchor` before reading a large file, built from the standard library only. [skill-seekers Search index inside the skill]
- Gate on a numeric quality threshold; keep readability metrics informational. [skill-seekers Quality, sync & scale]
- Re-scrape on source change so a generated skill does not go stale. [skill-seekers Quality, sync & scale]
- Prefer token-lean defaults; full issue history is no longer bundled by default. [skill-seekers New in v3.9.0]

Rejected: the claim that 500+ line `SKILL.md` files signal real quality. Length is not quality and contradicts progressive disclosure. [skill-seekers Why it matters] The speed claims ("99% faster") are unsupported marketing. [skill-seekers Why it matters]

The lesson for generated skills: a generator that dumps scraped text produces sprawl; a human or agent pass must prune, add triggers and test it like any other skill. See [antipatterns.md](antipatterns.md) for the smells to check; read it when reviewing a generated skill.
