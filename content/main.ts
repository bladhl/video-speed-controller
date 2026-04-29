/* ═══════════════════════════════════════════════════
   Video Speed Controller — Entry Point
   ═══════════════════════════════════════════════════

   Per-tab state (currentSpeed, autoSkip, theme, accent)
   is held in memory here and mirrored to the background
   SW's chrome.storage.session keyed by tabId, so a tab
   reload restores its previous state. Different tabs
   stay independent — the SW cleans up on tab close.      */

import {
  VSC,
  type VSCMessage,
  type VSCPosition,
  type VSCSessionState,
  type VSCStateResponse,
  type VSCTheme,
  type VSCAccent,
} from "../constants";
import * as Overlay from "./overlay";
import * as AutoSkip from "./autoskip";

let currentSpeed: number = VSC.DEFAULT_SPEED;
let autoSkip = false;
let theme: VSCTheme = VSC.DEFAULT_THEME;
let accent: VSCAccent = VSC.DEFAULT_ACCENT;
let minimized = false;
let position: VSCPosition | null = null;

void boot();

async function boot(): Promise<void> {
  await loadPersistedState();
  // Apply the (possibly restored) theme so the overlay built later
  // inherits the right CSS variables.
  VSC.applyTheme(document.documentElement, theme, accent);
  notifyIconUpdate();
  init();
}

/* ── Popup ↔ content script messaging ── */
chrome.runtime.onMessage.addListener((msg: VSCMessage, _sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string") return;

  switch (msg.type) {
    case VSC.MSG.GET_STATE: {
      const response: VSCStateResponse = {
        speed: currentSpeed,
        autoSkip,
        theme,
        accent,
        hasVideo: !!getVideo(),
      };
      sendResponse(response);
      return;
    }

    case VSC.MSG.SET_SPEED:
      setSpeed(VSC.parseSpeed(msg.value));
      sendResponse({ ok: true });
      return;

    case VSC.MSG.SET_AUTOSKIP:
      autoSkip = !!msg.value;
      if (Overlay.isReady()) Overlay.updateAutoSkip(autoSkip);
      saveState();
      sendResponse({ ok: true });
      return;

    case VSC.MSG.SET_THEME:
      theme = VSC.parseTheme(msg.value);
      VSC.applyTheme(document.documentElement, theme, accent);
      notifyIconUpdate();
      saveState();
      sendResponse({ ok: true });
      return;

    case VSC.MSG.SET_ACCENT:
      accent = VSC.parseAccent(msg.value);
      VSC.applyTheme(document.documentElement, theme, accent);
      notifyIconUpdate();
      saveState();
      sendResponse({ ok: true });
      return;
  }
});

/* ── Per-tab persistence ──
   The background SW owns the chrome.storage.session keyed by tabId.
   We hand it a snapshot on every change and ask for one on boot.    */
async function loadPersistedState(): Promise<void> {
  try {
    const res = (await chrome.runtime.sendMessage({
      type: VSC.MSG.LOAD_STATE,
    })) as VSCSessionState | null | undefined;
    if (!res) return;
    currentSpeed = VSC.parseSpeed(res.speed);
    autoSkip = !!res.autoSkip;
    theme = VSC.parseTheme(res.theme);
    accent = VSC.parseAccent(res.accent);
    minimized = !!res.minimized;
    position = res.position ?? null;
  } catch {
    // SW unreachable or extension context invalidated — defaults apply.
  }
}

/**
 * Coalesce burst writes (e.g. mashing `]` to ramp speed) into a single
 * SW round-trip. The latest snapshot wins; we only ever fire the most
 * recent state, so the trailing save is always correct.
 */
const SAVE_DEBOUNCE_MS = 150;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function saveState(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
}

function flushSave(): void {
  saveTimer = null;
  const state: VSCSessionState = {
    speed: currentSpeed,
    autoSkip,
    theme,
    accent,
    minimized,
    position,
  };
  try {
    void chrome.runtime
      .sendMessage({ type: VSC.MSG.SAVE_STATE, state })
      .catch(() => {});
  } catch {
    /* extension context invalidated — ignore */
  }
}

// Flush any pending snapshot before the page unloads, so a fast tab
// close right after a state change doesn't lose the last write.
window.addEventListener("pagehide", () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    flushSave();
  }
});

/** Ask the background SW to redraw the toolbar icon for THIS tab. */
function notifyIconUpdate(): void {
  try {
    const msg: VSCMessage = { type: "VSC_UPDATE_ICON", theme, accent };
    chrome.runtime.sendMessage(msg).catch(() => {
      // SW may not be awake yet — fine, it'll catch up
    });
  } catch {
    /* extension context invalidated (e.g. on reload) — ignore */
  }
}

function init(): void {
  observeDom();
  listenRateChange();
  listenKeys();
  if (getVideo()) ensureUI();
}

/** Build the overlay lazily — only once, and only on pages with a video. */
function ensureUI(): void {
  if (Overlay.isReady()) return;
  Overlay.init({
    initialSpeed: currentSpeed,
    initialAutoSkip: autoSkip,
    initialMinimized: minimized,
    initialPosition: position,
    onChangeSpeed: changeSpeed,
    onSetSpeed: setSpeed,
    onToggleAutoSkip: toggleAutoSkip,
    onToggle: handleToggle,
    onMove: handleMove,
  });
  applySpeed();
}

function handleToggle(isMin: boolean): void {
  minimized = isMin;
  saveState();
}

function handleMove(pos: VSCPosition): void {
  position = pos;
  saveState();
}

function getVideo(): HTMLVideoElement | null {
  return document.querySelector<HTMLVideoElement>("video");
}

function applySpeed(): void {
  const v = getVideo();
  if (v) v.playbackRate = currentSpeed;
  if (Overlay.isReady()) Overlay.updateSpeed(currentSpeed);
}

/* ── Shared DOM observer ──
   Drives BOTH video detection (so the overlay appears when the page
   swaps in a <video>) AND auto-skip. 500ms debounce keeps CPU low on
   mutation-heavy sites like YouTube.                                */
function observeDom(): void {
  const skipSelector = VSC.getSkipSelectors(location.hostname).join(", ");
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const observer = new MutationObserver(() => {
    if (debounceTimer) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;

      const v = getVideo();
      if (v) {
        if (!Overlay.isReady()) ensureUI();
        if (v.playbackRate !== currentSpeed) v.playbackRate = currentSpeed;
      }

      if (autoSkip && skipSelector) AutoSkip.tryClick(skipSelector);
    }, 500);
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

/** Re-apply speed whenever any video's rate is changed externally. */
function listenRateChange(): void {
  document.addEventListener(
    "ratechange",
    (e: Event) => {
      const target = e.target;
      if (
        target instanceof HTMLVideoElement &&
        target.playbackRate !== currentSpeed
      ) {
        target.playbackRate = currentSpeed;
      }
    },
    true
  );
}

function listenKeys(): void {
  document.addEventListener("keydown", (e: KeyboardEvent) => {
    if (!getVideo()) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.tagName === "INPUT" ||
      target?.tagName === "TEXTAREA" ||
      target?.isContentEditable
    ) {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    switch (e.key) {
      case "]":
      case "}":
        e.preventDefault();
        changeSpeed(VSC.STEP);
        break;
      case "[":
      case "{":
        e.preventDefault();
        changeSpeed(-VSC.STEP);
        break;
      case "\\":
      case "|":
        e.preventDefault();
        setSpeed(VSC.DEFAULT_SPEED);
        break;
      case ";":
      case ":":
        e.preventDefault();
        ensureUI();
        Overlay.toggle();
        break;
    }
  });
}

function changeSpeed(delta: number): void {
  setSpeed(Math.round((currentSpeed + delta) * 100) / 100);
}

function setSpeed(speed: number): void {
  currentSpeed = VSC.clamp(speed);
  applySpeed();
  if (Overlay.isReady()) Overlay.showToast(currentSpeed);
  saveState();
}

function toggleAutoSkip(): void {
  autoSkip = !autoSkip;
  if (Overlay.isReady()) Overlay.updateAutoSkip(autoSkip);
  saveState();
}
