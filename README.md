# Video Speed Controller

A Chrome extension (Manifest V3) that controls video playback speed and auto-skips intros, recaps, and ads on any site with a `<video>` element — Netflix, YouTube, Prime Video, Disney+, Crunchyroll, Hulu, HBO Max, and more.

## Features

- Adjust playback speed from **0.25× to 4×** in 0.25× steps
- One-click presets (`0.5× / 1× / 1.5× / 2× / 2.5× / 3×`)
- **Auto-skip** intros, recaps, ads, and "next episode" prompts (per-site selectors)
- Floating draggable overlay with a minimized mini-button mode
- **Per-tab state** — different tabs can run different speeds, themes, and auto-skip settings without interfering
- State (speed, auto-skip, theme, accent, overlay position, minimized state) **survives tab reloads** via `chrome.storage.session`
- Two themes (Default + Catppuccin Macchiato) with a 14-color accent picker
- Keyboard shortcuts

## Install

### From source (developer mode)

```sh
pnpm install
pnpm build
```

Then in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → pick the generated `dist/` folder
4. Visit any site with a video to test

After code changes, keep `pnpm watch` running, click the ↺ refresh icon on the extension card, then reload the tab.

## Keyboard shortcuts

| Key | Action               |
|-----|----------------------|
| `]` | Speed up 0.25×       |
| `[` | Slow down 0.25×      |
| `\` | Reset to 1×          |
| `;` | Toggle overlay panel |

Shortcuts are active only when a `<video>` element exists, and are ignored while typing in inputs / `contentEditable` or when any modifier key is held.

## Supported sites

Auto-skip selectors are bundled for: Netflix, YouTube, Prime Video, Amazon, Disney+, Hulu, HBO Max, Max, Crunchyroll, Paramount+, Peacock TV, Apple TV+. Speed control works on **any** site with a `<video>` element. Adding a new site is one entry in `SKIP_SELECTORS_BY_HOST` in [constants.ts](constants.ts).

## Development

```sh
pnpm watch       # esbuild --watch (rebuilds dist/ on save)
pnpm typecheck   # tsc --noEmit
pnpm test        # node --import tsx --test tests/**/*.test.ts
pnpm lint        # typecheck + tests in one shot
```

Source is **TypeScript with ES modules**, bundled by **esbuild** into `dist/`. Tests run on `.ts` files directly via `tsx`. Requires **Node 20+** and **pnpm**.

## Project layout

```
manifest.json     MV3 manifest (copied as-is to dist/)
build.mjs         esbuild bundler script
constants.ts      shared VSC constants + types
shared.css        design tokens (CSS vars)
content/          content script — overlay, drag, auto-skip, entry
popup/            popup UI (HTML/CSS/TS)
background.ts     service worker (per-tab icon + session state)
icons/            48px / 128px PNG icons
tests/            node:test on .ts via tsx
dist/             build output (gitignored — Chrome loads this)
```

See [AGENTS.md](AGENTS.md) for the full architecture write-up (state flow, message types, build pipeline). It is the canonical reference for both human contributors and AI coding assistants — `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` are short stubs that defer to it.

## Contributing

Contributions are welcome from everyone — whether you write code by hand or with the help of an AI assistant (Claude, Gemini, Copilot, OpenCode, Codex, Cursor, Aider, etc.). Both styles get the same review. Read [AGENTS.md](AGENTS.md) first; the project rules are identical regardless of how the code was written. PRs must pass `pnpm lint` (typecheck + tests).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
