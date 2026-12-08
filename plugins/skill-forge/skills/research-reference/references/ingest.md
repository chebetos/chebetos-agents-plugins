# Ingesting Sources

Convert every Source into Markdown in `${staging}`, the directory given in `SKILL.md`. Staging is never committed, and neither is any original PDF or EPUB (ADR 0011).

## Tools

| Source type          | Tool               | Check               |
| -------------------- | ------------------ | ------------------- |
| URL                  | `WebFetch`         | none                |
| EPUB, HTML, DOCX, MD | `pandoc` (brew)    | `pandoc --version`  |
| PDF                  | `docling` (pinned) | `docling --version` |

If a tool is missing, stop and give the install command. Do not install it yourself.

```bash
brew install pandoc
uv tool install docling==2.151.1
```

Docling is pinned to an exact version at least 5 days old. Before using it, check whether a newer release is at least 5 days old and propose the bump to the user instead of taking `latest`. Docling downloads its models on first use; tell the user before the first PDF.

## Recipes

Name each output `${source-id}.md`, where `${source-id}` is a short stable id such as `agentskills-spec`.

```bash
# EPUB, DOCX, HTML or Markdown to GitHub-flavoured Markdown
pandoc --from epub --to gfm --wrap=none -o "${staging}/${source-id}.md" "${file}"

# Local HTML page
pandoc --from html --to gfm --wrap=none -o "${staging}/${source-id}.md" "${file}"

# PDF
docling --to md --output "${staging}" "${file}"
```

Use `--from` explicitly. For a URL, call `WebFetch` and save the Markdown it returns. When the page is behind a login, ask the user for a copy instead of working around it.

## Check the result

- The output exists and is not empty.
- Headings survived. A flat wall of text means the conversion failed; try the other tool or ask the user.
- Scanned PDFs may come out empty or garbled; say so and ask for another format.

## Record each Source

Compute the hash of the original and keep it for `SOURCES.md`:

```bash
shasum -a 256 "${file}"
```

For a URL, hash the converted Markdown instead and note the fetch date. The hash lets `update` tell whether a Source changed.

## Large Sources

A book yields a very long Markdown file. Do not split it by hand: the `source-digester` reads it in chunks. If it exceeds what one subagent can read, split it by chapter into `${source-id}-${n}.md` and launch one digester per part.
