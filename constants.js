/* ═══════════════════════════════════════════════════
   Video Speed Controller — Shared Constants
   ═══════════════════════════════════════════════════ */

// eslint-disable-next-line no-unused-vars
const VSC = Object.freeze({
  STEP: 0.25,
  MIN_SPEED: 0.25,
  MAX_SPEED: 4.0,
  PRESETS: [0.5, 1, 1.5, 2, 2.5, 3],
  DEFAULT_SPEED: 1.0,
  DEFAULT_THEME: "default",
  DEFAULT_ACCENT: "green",
  THEMES: ["default", "catppuccin"],

  /** Message types exchanged between popup ↔ content script ↔ background SW. */
  MSG: {
    GET_STATE:    "VSC_GET_STATE",
    SET_SPEED:    "VSC_SET_SPEED",
    SET_AUTOSKIP: "VSC_SET_AUTOSKIP",
    SET_THEME:    "VSC_SET_THEME",
    SET_ACCENT:   "VSC_SET_ACCENT",
    UPDATE_ICON:  "VSC_UPDATE_ICON",
  },

  /** Catppuccin Macchiato accent palette — name → hex (https://catppuccin.com/palette). */
  CATPPUCCIN_ACCENTS: [
    { name: "rosewater", hex: "#f4dbd6" },
    { name: "flamingo",  hex: "#f0c6c6" },
    { name: "pink",      hex: "#f5bde6" },
    { name: "mauve",     hex: "#c6a0f6" },
    { name: "red",       hex: "#ed8796" },
    { name: "maroon",    hex: "#ee99a0" },
    { name: "peach",     hex: "#f5a97f" },
    { name: "yellow",    hex: "#eed49f" },
    { name: "green",     hex: "#a6da95" },
    { name: "teal",      hex: "#8bd5ca" },
    { name: "sky",       hex: "#91d7e3" },
    { name: "sapphire",  hex: "#7dc4e4" },
    { name: "blue",      hex: "#8aadf4" },
    { name: "lavender",  hex: "#b7bdf8" },
  ],

  /** Per-host auto-skip selectors. Matched via substring on location.hostname. */
  SKIP_SELECTORS_BY_HOST: {
    "netflix.com": [
      "[data-uia='player-skip-intro']",
      "[data-uia='player-skip-recap']",
      "[data-uia='player-skip-preplay']",
      "[data-uia='next-episode-seamless-button']",
      "[data-uia='next-episode-seamless-button-draining']",
      ".watch-video--skip-content-button",
    ],
    // YouTube: ONLY ad-skip buttons. Do NOT add end-card / up-next / recommendation
    // overlays here — they are <a> links to other videos and will cause an infinite
    // navigation loop (see tests/skip-selectors.test.js).
    "youtube.com": [
      ".ytp-ad-skip-button",
      ".ytp-ad-skip-button-modern",
      ".ytp-skip-ad-button",
    ],
    "primevideo.com": [
      ".atvwebplayersdk-skipelement-button",
      "[data-testid='skip-intro-button']",
      "[data-testid='skip-recap-button']",
      "[data-testid='next-episode-button']",
    ],
    "amazon.com": [
      ".atvwebplayersdk-skipelement-button",
    ],
    "disneyplus.com": [
      ".skip__button",
      "[data-testid='skip-button']",
      "button[aria-label*='Skip']",
    ],
    "hulu.com": [
      "button[aria-label*='Skip Intro']",
      "button[aria-label*='Skip Credits']",
    ],
    "hbomax.com": [
      "button[data-testid='SkipButton']",
    ],
    "max.com": [
      "button[data-testid='SkipButton']",
    ],
    "crunchyroll.com": [
      "[data-testid='skipIntroText']",
      ".skip-intro",
      "[data-t='skip-intro-button']",
    ],
    "paramountplus.com": [
      "button.skip-button",
    ],
    "peacocktv.com": [
      "button[aria-label*='Skip']",
    ],
    "apple.com": [
      ".skip-button",
    ],
  },

  /** Clamp speed within allowed range */
  clamp(speed) {
    return Math.min(this.MAX_SPEED, Math.max(this.MIN_SPEED, speed));
  },

  /** Safe parse with NaN guard — returns DEFAULT_SPEED on bad input */
  parseSpeed(raw) {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? this.clamp(n) : this.DEFAULT_SPEED;
  },

  /** Format speed for display: 1 → "1", 1.5 → "1.5", 1.25 → "1.25" */
  formatSpeed(s) {
    return s % 1 === 0 ? s.toFixed(0) : s.toFixed(2).replace(/0$/, "");
  },

  /** Sanitize a theme value; falls back to DEFAULT_THEME if unknown. */
  parseTheme(raw) {
    return this.THEMES.includes(raw) ? raw : this.DEFAULT_THEME;
  },

  /** Sanitize an accent name; falls back to DEFAULT_ACCENT if unknown. */
  parseAccent(raw) {
    return this.CATPPUCCIN_ACCENTS.some((a) => a.name === raw)
      ? raw
      : this.DEFAULT_ACCENT;
  },

  /** Set/clear data-vsc-theme + data-vsc-accent on a root element (html). */
  applyTheme(root, theme, accent) {
    if (!root) return;
    const t = this.parseTheme(theme);
    if (t === "default") {
      root.removeAttribute("data-vsc-theme");
      root.removeAttribute("data-vsc-accent");
    } else {
      root.setAttribute("data-vsc-theme", t);
      root.setAttribute("data-vsc-accent", this.parseAccent(accent));
    }
  },

  /** Return the list of skip selectors that apply to the current host. */
  getSkipSelectors(hostname) {
    const host = (hostname || "").toLowerCase();
    const matched = [];
    for (const [key, list] of Object.entries(this.SKIP_SELECTORS_BY_HOST)) {
      if (host.includes(key)) matched.push(...list);
    }
    return matched;
  },
});
