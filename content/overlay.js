/* ═══════════════════════════════════════════════════
   Video Speed Controller — Overlay + Toast
   ═══════════════════════════════════════════════════

   Owns all UI under #vsc-overlay and #vsc-toast. Pure DOM —
   no storage, no observers. main.js wires the callbacks.     */

(function () {
  "use strict";
  window.VSCApp = window.VSCApp || {};

  let overlayEl = null;
  let toastEl = null;
  let speedValEl = null;
  let miniBtnEl = null;
  let skipToggleEl = null;
  let presetBtns = [];
  let toastTimer = null;
  let cb = null; // callbacks passed to init()

  function isReady() {
    return overlayEl !== null;
  }

  /**
   * Build overlay + toast and wire up user actions.
   *   opts.initialSpeed, opts.initialAutoSkip  — starting display state
   *   opts.onChangeSpeed(delta)                — +/- buttons
   *   opts.onSetSpeed(speed)                   — reset + preset buttons
   *   opts.onToggleAutoSkip()                  — skip toggle button
   */
  function init(opts) {
    if (overlayEl) return;
    cb = opts;
    createOverlay(opts.initialSpeed, opts.initialAutoSkip);
    createToast();
  }

  function createOverlay(initialSpeed, initialAutoSkip) {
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
    minusBtn.addEventListener("click", () => cb.onChangeSpeed(-VSC.STEP));

    const resetBtn = document.createElement("button");
    resetBtn.className = "vsc-btn vsc-btn-reset";
    resetBtn.textContent = "1×";
    resetBtn.addEventListener("click", () => cb.onSetSpeed(VSC.DEFAULT_SPEED));

    const plusBtn = document.createElement("button");
    plusBtn.className = "vsc-btn vsc-btn-plus";
    plusBtn.textContent = "+";
    plusBtn.addEventListener("click", () => cb.onChangeSpeed(VSC.STEP));

    controls.append(minusBtn, resetBtn, plusBtn);

    // Presets
    const presetsRow = document.createElement("div");
    presetsRow.className = "vsc-presets";
    presetBtns = [];
    for (const p of VSC.PRESETS) {
      const btn = document.createElement("button");
      btn.className = "vsc-preset" + (p === initialSpeed ? " vsc-active" : "");
      btn.dataset.speed = p;
      btn.textContent = p + "×";
      btn.addEventListener("click", () => cb.onSetSpeed(p));
      presetsRow.appendChild(btn);
      presetBtns.push(btn);
    }

    // Auto-skip toggle
    skipToggleEl = document.createElement("button");
    skipToggleEl.className = "vsc-skip-toggle" + (initialAutoSkip ? " vsc-active" : "");
    skipToggleEl.textContent = initialAutoSkip ? "Auto-Skip: ON" : "Auto-Skip: OFF";
    skipToggleEl.addEventListener("click", cb.onToggleAutoSkip);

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
    VSCApp.Drag.makeDraggable(overlayEl, titleBar, { onClick: null });
    VSCApp.Drag.makeDraggable(overlayEl, miniBtnEl, { onClick: toggle });
  }

  function createToast() {
    toastEl = document.createElement("div");
    toastEl.id = "vsc-toast";
    document.body.appendChild(toastEl);
  }

  function toggle() {
    if (!overlayEl) return;
    overlayEl.classList.toggle("vsc-minimized");
  }

  function updateSpeed(speed) {
    if (speedValEl) speedValEl.textContent = VSC.formatSpeed(speed);
    if (miniBtnEl) miniBtnEl.textContent = VSC.formatSpeed(speed) + "×";
    for (const btn of presetBtns) {
      btn.classList.toggle("vsc-active", parseFloat(btn.dataset.speed) === speed);
    }
  }

  function updateAutoSkip(on) {
    if (!skipToggleEl) return;
    skipToggleEl.classList.toggle("vsc-active", on);
    skipToggleEl.textContent = on ? "Auto-Skip: ON" : "Auto-Skip: OFF";
  }

  function showToast(speed) {
    if (!toastEl) return;
    toastEl.textContent = speed + "×";
    toastEl.classList.add("vsc-toast-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("vsc-toast-show"), 800);
  }

  function kbd(text) {
    const el = document.createElement("kbd");
    el.textContent = text;
    return el;
  }

  window.VSCApp.Overlay = { init, isReady, toggle, updateSpeed, updateAutoSkip, showToast };
})();
