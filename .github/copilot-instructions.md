# Copilot instructions

The canonical contributor + architecture notes for this repo live in **[../AGENTS.md](../AGENTS.md)** — please read that file first before making changes. Do not duplicate content here; AGENTS.md is the single source of truth for all AI assistants and human contributors.

## Critical rule (don't miss this)

When adding a new entry to `SKIP_SELECTORS_BY_HOST` in [../constants.ts](../constants.ts), every selector must target a button that **dismisses an overlay** (skip intro, skip ad, next episode). NEVER add selectors for end-cards, up-next overlays, or recommendation links — those are `<a>` elements that navigate to another video, causing an infinite loop on auto-skip. This is locked down by [../tests/skip-selectors.test.ts](../tests/skip-selectors.test.ts).
