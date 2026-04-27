/* ═══════════════════════════════════════════════════
   Video Speed Controller — Overlay + Toast
   ═══════════════════════════════════════════════════

   Owns all UI under #vsc-overlay and #vsc-toast. Pure DOM —
   no storage, no observers. main.ts wires the callbacks.     */

import { VSC } from "../constants";
import { makeDraggable } from "./drag";

export interface VSCOverlayInitOptions {
  initialSpeed: number;
  initialAutoSkip: boolean;
  onChangeSpeed: (delta: number) => void;
  onSetSpeed: (speed: number) => void;
  onToggleAutoSkip: () => void;
}

let overlayEl: HTMLDivElement | null = null;
let toastEl: HTMLDivElement | null = null;
let speedValEl: HTMLSpanElement | null = null;
let miniBtnEl: HTMLButtonElement | null = null;
let skipToggleEl: HTMLButtonElement | null = null;
let presetBtns: HTMLButtonElement[] = [];
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let cb: VSCOverlayInitOptions | null = null;

export function isReady(): boolean {
  return overlayEl !== null;
}

/**
 * Build overlay + toast and wire up user actions.
 *   opts.initialSpeed, opts.initialAutoSkip  — starting display state
 *   opts.onChangeSpeed(delta)                — +/- buttons
 *   opts.onSetSpeed(speed)                   — reset + preset buttons
 *   opts.onToggleAutoSkip()                  — skip toggle button
 */
export function init(opts: VSCOverlayInitOptions): void {
  if (overlayEl) return;
  cb = opts;
  createOverlay(opts.initialSpeed, opts.initialAutoSkip);
  createToast();
}

function createOverlay(initialSpeed: number, initialAutoSkip: boolean): void {
  const callbacks = cb!;

  overlayEl = document.createElement("div");
  overlayEl.id = "vsc-overlay";
  overlayEl.className = "vsc-visible";

  const panel = document.createElement("div");
  panel.className = "vsc-panel";

  // Title bar
  const titleBar = document.createElement("div");
  titleBar.className = "vsc-title-bar";

  const title = document.createElement("span");
  title.className = "vsc-title";
  title.textContent = "Speed";

  const closeBtn = document.createElement("button");
  closeBtn.className = "vsc-close-btn";
  closeBtn.title = "Minimize";
  closeBtn.textContent = "✕";
  closeBtn.addEventListener("click", toggle);

  titleBar.append(title, closeBtn);

  // Speed display
  const speedDisplay = document.createElement("div");
  speedDisplay.className = "vsc-speed-display";

  speedValEl = document.createElement("span");
  speedValEl.className = "vsc-speed-value";
  speedValEl.textContent = VSC.formatSpeed(initialSpeed);

  const speedSuffix = document.createElement("span");
  speedSuffix.className = "vsc-speed-suffix";
  speedSuffix.textContent = "×";

  speedDisplay.append(speedValEl, speedSuffix);

  // Controls row
  const controls = document.createElement("div");
  controls.className = "vsc-controls";

  const minusBtn = document.createElement("button");
  minusBtn.className = "vsc-btn vsc-btn-minus";
  minusBtn.textContent = "−";
  minusBtn.addEventListener("click", () => callbacks.onChangeSpeed(-VSC.STEP));

  const resetBtn = document.createElement("button");
  resetBtn.className = "vsc-btn vsc-btn-reset";
  resetBtn.textContent = "1×";
  resetBtn.addEventListener("click", () => callbacks.onSetSpeed(VSC.DEFAULT_SPEED));

  const plusBtn = document.createElement("button");
  plusBtn.className = "vsc-btn vsc-btn-plus";
  plusBtn.textContent = "+";
  plusBtn.addEventListener("click", () => callbacks.onChangeSpeed(VSC.STEP));

  controls.append(minusBtn, resetBtn, plusBtn);

  // Presets
  const presetsRow = document.createElement("div");
  presetsRow.className = "vsc-presets";
  presetBtns = [];
  for (const p of VSC.PRESETS) {
    const btn = document.createElement("button");
    btn.className = "vsc-preset" + (p === initialSpeed ? " vsc-active" : "");
    btn.dataset["speed"] = String(p);
    btn.textContent = p + "×";
    btn.addEventListener("click", () => callbacks.onSetSpeed(p));
    presetsRow.appendChild(btn);
    presetBtns.push(btn);
  }

  // Auto-skip toggle
  skipToggleEl = document.createElement("button");
  skipToggleEl.className = "vsc-skip-toggle" + (initialAutoSkip ? " vsc-active" : "");
  skipToggleEl.textContent = initialAutoSkip ? "Auto-Skip: ON" : "Auto-Skip: OFF";
  skipToggleEl.addEventListener("click", callbacks.onToggleAutoSkip);

  // Hint
  const hint = document.createElement("div");
  hint.className = "vsc-hint";
  hint.append(
    kbd("["), " slower · ",
    kbd("]"), " faster · ",
    kbd("\\"), " reset · ",
    kbd(";"), " toggle"
  );

  panel.append(titleBar, speedDisplay, controls, presetsRow, skipToggleEl, hint);

  // Mini button (visible when minimized)
  miniBtnEl = document.createElement("button");
  miniBtnEl.className = "vsc-mini-btn";
  miniBtnEl.title = "Open Speed Controller";
  miniBtnEl.textContent = VSC.formatSpeed(initialSpeed) + "×";

  overlayEl.append(panel, miniBtnEl);
  overlayEl.style.bottom = "80px";
  overlayEl.style.right = "24px";
  document.body.appendChild(overlayEl);

  // Draggable via title bar (panel mode) and mini button (minimized mode)
  makeDraggable(overlayEl, titleBar, { onClick: null });
  makeDraggable(overlayEl, miniBtnEl, { onClick: toggle });
}

function createToast(): void {
  toastEl = document.createElement("div");
  toastEl.id = "vsc-toast";
  document.body.appendChild(toastEl);
}

export function toggle(): void {
  if (!overlayEl) return;
  overlayEl.classList.toggle("vsc-minimized");
}

export function updateSpeed(speed: number): void {
  if (speedValEl) speedValEl.textContent = VSC.formatSpeed(speed);
  if (miniBtnEl) miniBtnEl.textContent = VSC.formatSpeed(speed) + "×";
  for (const btn of presetBtns) {
    btn.classList.toggle("vsc-active", parseFloat(btn.dataset["speed"] || "") === speed);
  }
}

export function updateAutoSkip(on: boolean): void {
  if (!skipToggleEl) return;
  skipToggleEl.classList.toggle("vsc-active", on);
  skipToggleEl.textContent = on ? "Auto-Skip: ON" : "Auto-Skip: OFF";
}

export function showToast(speed: number): void {
  if (!toastEl) return;
  toastEl.textContent = speed + "×";
  toastEl.classList.add("vsc-toast-show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl?.classList.remove("vsc-toast-show"), 800);
}

function kbd(text: string): HTMLElement {
  const el = document.createElement("kbd");
  el.textContent = text;
  return el;
}
