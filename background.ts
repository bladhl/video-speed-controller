/* ═══════════════════════════════════════════════════
   Video Speed Controller — Background SW
   ═══════════════════════════════════════════════════

   Per-tab toolbar icon. Each content script reports its
   theme/accent on init and on change; we draw an icon
   matching those colors and call chrome.action.setIcon
   with the sender's tabId, so two open tabs can show
   icons of different colors at the same time.            */

import {
  VSC,
  type VSCMessage,
  type VSCSessionState,
  type VSCTheme,
} from "./constants";

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface IconColors {
  surface: RGB;
  accent: RGB;
}

// Surface palette per theme (matches shared.css)
const THEME_SURFACE: Record<VSCTheme, RGB> = {
  default:    { r: 20, g: 20, b: 20 },  // #141414  --vsc-dark
  catppuccin: { r: 36, g: 39, b: 58 },  // #24273a  Macchiato Base
};

// Default-theme accent: original Spotify green (#1db954)
const DEFAULT_THEME_ACCENT: RGB = { r: 29, g: 185, b: 84 };

const ICON_SIZES = [16, 32, 48, 128] as const;

function hexToRgb(hex: string): RGB | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return null;
  const v = parseInt(m[1]!, 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

function getColors(theme: unknown, accent: unknown): IconColors {
  const t = VSC.parseTheme(theme);
  const surface = THEME_SURFACE[t];

  if (t === "catppuccin") {
    const a = VSC.parseAccent(accent);
    const entry = VSC.CATPPUCCIN_ACCENTS.find((x) => x.name === a);
    const accentRgb = entry ? hexToRgb(entry.hex) : null;
    return { surface, accent: accentRgb ?? DEFAULT_THEME_ACCENT };
  }
  return { surface, accent: DEFAULT_THEME_ACCENT };
}

function drawIcon(size: number, colors: IconColors): ImageData {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("OffscreenCanvas 2D context unavailable");
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  // Outer ring fills 96% of the canvas, inner surface 88%.
  const rOuter = size * 0.48;
  const rInner = size * 0.44;

  ctx.fillStyle = "rgb(0, 0, 0)";
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgb(${colors.surface.r}, ${colors.surface.g}, ${colors.surface.b})`;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.fill();

  // Right-pointing play triangle — proportions match gen_icons.py
  ctx.fillStyle = `rgb(${colors.accent.r}, ${colors.accent.g}, ${colors.accent.b})`;
  ctx.beginPath();
  ctx.moveTo(cx + rInner * -0.30, cy + rInner * -0.40);
  ctx.lineTo(cx + rInner * -0.30, cy + rInner *  0.40);
  ctx.lineTo(cx + rInner *  0.40, cy);
  ctx.closePath();
  ctx.fill();

  return ctx.getImageData(0, 0, size, size);
}

async function setTabIcon(
  tabId: number,
  theme: unknown,
  accent: unknown
): Promise<void> {
  try {
    const colors = getColors(theme, accent);
    const imageData: { [size: number]: ImageData } = {};
    for (const size of ICON_SIZES) imageData[size] = drawIcon(size, colors);
    await chrome.action.setIcon({ tabId, imageData });
  } catch (err) {
    // Tab may have been closed mid-flight, or the SW lost extension context.
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("VSC: setIcon failed", msg);
  }
}

/* ── Per-tab session state (chrome.storage.session) ──
   Survives reloads and SW restarts but not browser close. Keyed by
   tabId so each tab keeps its own speed/autoSkip/theme/accent. The
   key is removed when the tab is closed.                            */
function stateKey(tabId: number): string {
  return `vsc:state:${tabId}`;
}

function sanitizeState(raw: unknown): VSCSessionState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r["speed"] !== "number" ||
    typeof r["autoSkip"] !== "boolean" ||
    typeof r["theme"] !== "string" ||
    typeof r["accent"] !== "string"
  ) {
    return null;
  }
  let position: VSCSessionState["position"] = null;
  const p = r["position"];
  if (p && typeof p === "object") {
    const pp = p as Record<string, unknown>;
    if (typeof pp["left"] === "number" && typeof pp["top"] === "number") {
      position = { left: pp["left"] as number, top: pp["top"] as number };
    }
  }
  return {
    speed: VSC.parseSpeed(r["speed"]),
    autoSkip: r["autoSkip"] as boolean,
    theme: VSC.parseTheme(r["theme"]),
    accent: VSC.parseAccent(r["accent"]),
    minimized: typeof r["minimized"] === "boolean" ? (r["minimized"] as boolean) : false,
    position,
  };
}

chrome.runtime.onMessage.addListener((msg: VSCMessage, sender, sendResponse) => {
  if (!msg) return;

  if (msg.type === VSC.MSG.UPDATE_ICON) {
    const tabId = sender.tab?.id;
    if (tabId == null) return;
    void setTabIcon(tabId, msg.theme, msg.accent);
    return;
  }

  if (msg.type === VSC.MSG.LOAD_STATE) {
    const tabId = sender.tab?.id;
    if (tabId == null) {
      sendResponse(null);
      return;
    }
    const key = stateKey(tabId);
    chrome.storage.session
      .get(key)
      .then((data) => sendResponse(sanitizeState(data[key])))
      .catch(() => sendResponse(null));
    return true; // async sendResponse
  }

  if (msg.type === VSC.MSG.SAVE_STATE) {
    const tabId = sender.tab?.id;
    if (tabId == null) return;
    const clean = sanitizeState(msg.state);
    if (!clean) return;
    void chrome.storage.session.set({ [stateKey(tabId)]: clean });
    return;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(stateKey(tabId)).catch(() => {});
});
