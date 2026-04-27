/**
 * Bundles the extension to dist/ via esbuild.
 *
 *   - content/main.ts → dist/content.js  (IIFE — Chrome injects it as a classic script;
 *     content scripts in MV3 cannot be ES modules.)
 *   - background.ts   → dist/background.js  (ESM — manifest declares "type": "module").
 *   - popup/popup.ts  → dist/popup/popup.js (ESM — popup.html uses <script type="module">).
 *
 * Static assets (manifest.json, *.css, popup.html, icons/) are copied as-is.
 *
 * Run via `pnpm build` (or `pnpm watch` for the watch variant).
 */

import esbuild from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";

const OUT = "dist";
const watch = process.argv.includes("--watch");

if (existsSync(OUT)) await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const sharedOpts = {
  bundle: true,
  target: "chrome120",
  sourcemap: true,
  logLevel: "info",
};

// Content script — bundled as a single classic script (IIFE) since Chrome
// MV3 does not support ES modules in content scripts.
const contentBuild = {
  ...sharedOpts,
  entryPoints: [{ in: "content/main.ts", out: "content" }],
  outdir: OUT,
  format: "iife",
};

// Background SW + popup — both can use ES modules in MV3.
const moduleBuild = {
  ...sharedOpts,
  entryPoints: [
    { in: "background.ts", out: "background" },
    { in: "popup/popup.ts", out: "popup/popup" },
  ],
  outdir: OUT,
  format: "esm",
};

if (watch) {
  const ctxA = await esbuild.context(contentBuild);
  const ctxB = await esbuild.context(moduleBuild);
  await Promise.all([ctxA.watch(), ctxB.watch()]);
  await copyAssets();
  console.log("✓ watching (Ctrl+C to stop)");
} else {
  await Promise.all([esbuild.build(contentBuild), esbuild.build(moduleBuild)]);
  await copyAssets();
  console.log(`✓ build complete → ${OUT}/`);
}

async function copyAssets() {
  await cp("manifest.json", `${OUT}/manifest.json`);
  await cp("shared.css", `${OUT}/shared.css`);
  await mkdir(`${OUT}/content`, { recursive: true });
  await cp("content/overlay.css", `${OUT}/content/overlay.css`);
  await mkdir(`${OUT}/popup`, { recursive: true });
  await cp("popup/popup.html", `${OUT}/popup/popup.html`);
  await cp("popup/popup.css", `${OUT}/popup/popup.css`);
  // Only ship the PNGs — gen_icons.py is a dev tool.
  await mkdir(`${OUT}/icons`, { recursive: true });
  await cp("icons/icon48.png", `${OUT}/icons/icon48.png`);
  await cp("icons/icon128.png", `${OUT}/icons/icon128.png`);
}
