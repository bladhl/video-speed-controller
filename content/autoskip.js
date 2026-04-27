/* ═══════════════════════════════════════════════════
   Video Speed Controller — Auto-Skip Click
   ═══════════════════════════════════════════════════

   Stateless click helper — the shared MutationObserver in main.js
   calls tryClick(selector) whenever mutations settle. Guards below
   are the hard backstop against infinite-click loops (YouTube bug,
   2026-04-21).                                                    */

(function () {
  "use strict";
  window.VSCApp = window.VSCApp || {};

  const MIN_CLICK_INTERVAL_MS = 1500;
  let lastClickAt = 0;
  const recentlyClicked = new WeakSet();

  function tryClick(selector) {
    if (!selector) return;
    const now = Date.now();
    if (now - lastClickAt < MIN_CLICK_INTERVAL_MS) return;

    const btn = document.querySelector(selector);
    if (!btn) return;
    if (btn.offsetParent === null) return; // hidden
    if (btn.disabled) return;
    if (recentlyClicked.has(btn)) return;

    recentlyClicked.add(btn);
    lastClickAt = now;
    btn.click();
  }

  window.VSCApp.AutoSkip = { tryClick };
})();
