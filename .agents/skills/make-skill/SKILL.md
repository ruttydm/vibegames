---
name: make-skill
description: Write, trim, review, or delete a skill in .agents/skills/. Use before creating a skill, when a repeated mistake needs a durable guardrail, when a SKILL.md approaches 500 lines, or when a workflow changes and a skill may be stale.
---

# Make a skill

A skill gives a capable model what it cannot infer from the codebase: intent, non-obvious context, repo-specific commands, and mistakes we already made. Everything else wastes attention.

## First, question whether it should be a skill

1. **Can a check enforce it?** If a rule has no exceptions (imports, boundaries, lockstep determinism, secret patterns, file sizes, missing assets), add a guard in `scripts/guards/` or a rule in `eslint.config.mjs` instead of writing prose. Code -> checks -> proof -> words last.
2. **Extend or delete before adding.** Check `.agents/skills/` and `AGENTS.md` first. Replace or tighten an existing skill instead of adding a sibling. Delete obsolete skills in the same PR.
3. **Keep game-specific gotchas next to the game.** Per-game invariants belong in `app/games/<slug>/AGENTS.md`, not in a skill.

## What goes in

- **Frontmatter:** `name` (must match the folder name) and `description` written as a trigger (what it does and *when to use it*).
- **Intent and constraints:** the goal, non-obvious rules, and what "done" looks like — not obvious step-by-step advice.
- **Pointers to authorities:** link to scripts, tests, or source files rather than copying flags or schemas that drift.
- **Gotchas:** real failures with their root cause. Whenever a gotcha can become a guard in `scripts/guards/`, build the guard and delete the gotcha.

## What stays out

- General engineering advice, file trees the agent can inspect, dates, counts, SHAs, and ALL-CAPS emphasis.
- Copy-pasted starter code over ~30 lines: put templates in `references/` and link them from `SKILL.md`.

## Layout & Limits

```text
.agents/skills/<name>/
  SKILL.md        under 500 lines (aim for under 150)
  references/     optional detail loaded only when needed (one level deep)
```

`.claude/skills` is a symlink to `../.agents/skills` — never create duplicate files in `.claude/skills`.

## Verify

Run `bun run guards` before opening a PR. It checks:
- Every skill directory has a `SKILL.md` with matching `name` and trigger `description`
- `SKILL.md` stays at or under 500 lines (`longSkills` ratchet)
- All referenced repo paths, relative links, headings, and `bun run` scripts exist
- The `.claude/skills` symlink is intact
