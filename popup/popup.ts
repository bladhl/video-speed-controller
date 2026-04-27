/* Video Speed Controller — Popup Script

   The popup reads/writes the **active tab's** in-memory state via
   chrome.tabs.sendMessage. State is per-tab — no storage, no
   cross-tab sync — so a different tab can have a different speed,
   auto-skip, and theme without interference.                       */

import {
  VSC,
  type VSCMessage,
  type VSCStateResponse,
  type VSCTheme,
  type VSCAccent,
} from "../constants";

let speed: number = VSC.DEFAULT_SPEED;
let autoSkip = false;
let theme: VSCTheme = VSC.DEFAULT_THEME;
let accent: VSCAccent = VSC.DEFAULT_ACCENT;
let activeTabId: number | null = null;
let connected = false;

const numEl = document.getElementById("speed-num") as HTMLSpanElement;
const skipBtn = document.getElementById("btn-skip") as HTMLButtonElement;
const themeToggle = document.getElementById("theme-toggle") as HTMLDivElement;
const accentPicker = document.getElementById("accent-picker") as HTMLDivElement;
const offlineEl = document.getElementById("offline-msg") as HTMLDivElement | null;

/* ── Build accent swatches ── */
VSC.CATPPUCCIN_ACCENTS.forEach(({ name, hex }) => {
  const sw = document.createElement("button");
  sw.className = "accent-swatch";
  sw.dataset["accent"] = name;
  sw.style.background = hex;
  sw.title = name;
  accentPicker.appendChild(sw);
});

/* ── Initial handshake with active tab ── */
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) {
    showOffline();
    return;
  }
  activeTabId = tab.id;
  const req: VSCMessage = { type: "VSC_GET_STATE" };
  chrome.tabs.sendMessage(tab.id, req, (res: VSCStateResponse | undefined) => {
    if (chrome.runtime.lastError || !res) {
      showOffline();
      return;
    }
    speed = VSC.parseSpeed(res.speed);
    autoSkip = !!res.autoSkip;
    theme = VSC.parseTheme(res.theme);
    accent = VSC.parseAccent(res.accent);
    connected = true;
    applyTheme();
    render();
  });
});

/* ── Buttons ── */
const decBtn = document.getElementById("btn-dec") as HTMLButtonElement;
const incBtn = document.getElementById("btn-inc") as HTMLButtonElement;
const rstBtn = document.getElementById("btn-rst") as HTMLButtonElement;

decBtn.addEventListener("click", () => change(-VSC.STEP));
incBtn.addEventListener("click", () => change(VSC.STEP));
rstBtn.addEventListener("click", () => set(VSC.DEFAULT_SPEED));

document.querySelectorAll<HTMLButtonElement>("#presets button").forEach((btn) => {
  btn.addEventListener("click", () => set(parseFloat(btn.dataset["s"] || "")));
});

skipBtn.addEventListener("click", () => {
  if (!connected) return;
  autoSkip = !autoSkip;
  send({ type: "VSC_SET_AUTOSKIP", value: autoSkip });
  render();
});

/* ── Theme + accent ── */
themeToggle.addEventListener("click", (e: MouseEvent) => {
  if (!connected) return;
  const target = e.target as Element | null;
  const btn = target?.closest<HTMLButtonElement>("button[data-theme]");
  if (!btn) return;
  theme = VSC.parseTheme(btn.dataset["theme"]);
  send({ type: "VSC_SET_THEME", value: theme });
  applyTheme();
  render();
});

accentPicker.addEventListener("click", (e: MouseEvent) => {
  if (!connected) return;
  const target = e.target as Element | null;
  const btn = target?.closest<HTMLButtonElement>(".accent-swatch");
  if (!btn) return;
  accent = VSC.parseAccent(btn.dataset["accent"]);
  send({ type: "VSC_SET_ACCENT", value: accent });
  applyTheme();
  render();
});

function send(msg: VSCMessage): void {
  if (!connected || activeTabId == null) return;
  chrome.tabs.sendMessage(activeTabId, msg, () => {
    if (chrome.runtime.lastError) {
      // Tab closed or content script unavailable mid-popup — drop silently.
    }
  });
}

function change(delta: number): void {
  if (!connected) return;
  set(Math.round((speed + delta) * 100) / 100);
}

function set(val: number): void {
  if (!connected) return;
  speed = VSC.clamp(val);
  send({ type: "VSC_SET_SPEED", value: speed });
  render();
}

function applyTheme(): void {
  VSC.applyTheme(document.documentElement, theme, accent);
}

function showOffline(): void {
  document.body.classList.add("offline");
  if (offlineEl) offlineEl.hidden = false;
  // Keep the popup visible at default values so users see what controls exist;
  // the .offline class disables interaction in CSS.
  applyTheme();
  render();
}

function render(): void {
  numEl.textContent = VSC.formatSpeed(speed);

  document.querySelectorAll<HTMLButtonElement>("#presets button").forEach((btn) => {
    btn.classList.toggle("active", parseFloat(btn.dataset["s"] || "") === speed);
  });

  skipBtn.classList.toggle("active", autoSkip);
  skipBtn.textContent = autoSkip ? "Auto-Skip: ON" : "Auto-Skip: OFF";

  themeToggle
    .querySelectorAll<HTMLButtonElement>("button[data-theme]")
    .forEach((b) => {
      b.classList.toggle("active", b.dataset["theme"] === theme);
    });
  accentPicker.hidden = theme !== "catppuccin";
  accentPicker
    .querySelectorAll<HTMLButtonElement>(".accent-swatch")
    .forEach((sw) => {
      sw.classList.toggle("active", sw.dataset["accent"] === accent);
    });
}
