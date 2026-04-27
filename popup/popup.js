/* Video Speed Controller — Popup Script

   The popup reads/writes the **active tab's** in-memory state via
   chrome.tabs.sendMessage. State is per-tab — no storage, no
   cross-tab sync — so a different tab can have a different speed,
   auto-skip, and theme without interference.                       */

let speed = VSC.DEFAULT_SPEED;
let autoSkip = false;
let theme = VSC.DEFAULT_THEME;
let accent = VSC.DEFAULT_ACCENT;
let activeTabId = null;
let connected = false;

const numEl = document.getElementById("speed-num");
const skipBtn = document.getElementById("btn-skip");
const themeToggle = document.getElementById("theme-toggle");
const accentPicker = document.getElementById("accent-picker");
const offlineEl = document.getElementById("offline-msg");

/* ── Build accent swatches ── */
VSC.CATPPUCCIN_ACCENTS.forEach(({ name, hex }) => {
  const sw = document.createElement("button");
  sw.className = "accent-swatch";
  sw.dataset.accent = name;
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
  chrome.tabs.sendMessage(tab.id, { type: VSC.MSG.GET_STATE }, (res) => {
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
document.getElementById("btn-dec").addEventListener("click", () => change(-VSC.STEP));
document.getElementById("btn-inc").addEventListener("click", () => change(VSC.STEP));
document.getElementById("btn-rst").addEventListener("click", () => set(VSC.DEFAULT_SPEED));

document.querySelectorAll("#presets button").forEach((btn) => {
  btn.addEventListener("click", () => set(parseFloat(btn.dataset.s)));
});

skipBtn.addEventListener("click", () => {
  if (!connected) return;
  autoSkip = !autoSkip;
  send(VSC.MSG.SET_AUTOSKIP, autoSkip);
  render();
});

/* ── Theme + accent ── */
themeToggle.addEventListener("click", (e) => {
  if (!connected) return;
  const btn = e.target.closest("button[data-theme]");
  if (!btn) return;
  theme = VSC.parseTheme(btn.dataset.theme);
  send(VSC.MSG.SET_THEME, theme);
  applyTheme();
  render();
});

accentPicker.addEventListener("click", (e) => {
  if (!connected) return;
  const btn = e.target.closest(".accent-swatch");
  if (!btn) return;
  accent = VSC.parseAccent(btn.dataset.accent);
  send(VSC.MSG.SET_ACCENT, accent);
  applyTheme();
  render();
});

function send(type, value) {
  if (!connected || activeTabId == null) return;
  chrome.tabs.sendMessage(activeTabId, { type, value }, () => {
    if (chrome.runtime.lastError) {
      // Tab closed or content script unavailable mid-popup — drop silently.
    }
  });
}

function change(delta) {
  if (!connected) return;
  set(Math.round((speed + delta) * 100) / 100);
}

function set(val) {
  if (!connected) return;
  speed = VSC.clamp(val);
  send(VSC.MSG.SET_SPEED, speed);
  render();
}

function applyTheme() {
  VSC.applyTheme(document.documentElement, theme, accent);
}

function showOffline() {
  document.body.classList.add("offline");
  if (offlineEl) offlineEl.hidden = false;
  // Keep the popup visible at default values so users see what controls exist;
  // the .offline class disables interaction in CSS.
  applyTheme();
  render();
}

function render() {
  numEl.textContent = VSC.formatSpeed(speed);

  document.querySelectorAll("#presets button").forEach((btn) => {
    btn.classList.toggle("active", parseFloat(btn.dataset.s) === speed);
  });

  skipBtn.classList.toggle("active", autoSkip);
  skipBtn.textContent = autoSkip ? "Auto-Skip: ON" : "Auto-Skip: OFF";

  themeToggle.querySelectorAll("button[data-theme]").forEach((b) => {
    b.classList.toggle("active", b.dataset.theme === theme);
  });
  accentPicker.hidden = theme !== "catppuccin";
  accentPicker.querySelectorAll(".accent-swatch").forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.accent === accent);
  });
}
