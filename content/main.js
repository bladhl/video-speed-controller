/* ═══════════════════════════════════════════════════
   Video Speed Controller — Entry Point
   ═══════════════════════════════════════════════════

   Per-tab state (currentSpeed, autoSkip, theme, accent)
   lives only in this content script — no chrome.storage,
   so two tabs can run independent speeds/themes without
   interfering. The popup talks to the active tab via
   chrome.tabs.sendMessage and reads/writes this state.    */

(function () {
  "use strict";
  window.VSCApp = window.VSCApp || {};

  let currentSpeed = VSC.DEFAULT_SPEED;
  let autoSkip = false;
  let theme = VSC.DEFAULT_THEME;
  let accent = VSC.DEFAULT_ACCENT;

  // Apply the default theme to the host page immediately so any overlay
  // built later inherits the right CSS variables.
  VSC.applyTheme(document.documentElement, theme, accent);
  notifyIconUpdate();

  init();

  /* ── Popup ↔ content script messaging ── */
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== "string") return;

    switch (msg.type) {
      case VSC.MSG.GET_STATE:
        sendResponse({
          speed: currentSpeed,
          autoSkip,
          theme,
          accent,
          hasVideo: !!getVideo(),
        });
        return;

      case VSC.MSG.SET_SPEED:
        setSpeed(VSC.parseSpeed(msg.value));
        sendResponse({ ok: true });
        return;

      case VSC.MSG.SET_AUTOSKIP:
        autoSkip = !!msg.value;
        if (VSCApp.Overlay.isReady()) VSCApp.Overlay.updateAutoSkip(autoSkip);
        sendResponse({ ok: true });
        return;

      case VSC.MSG.SET_THEME:
        theme = VSC.parseTheme(msg.value);
        VSC.applyTheme(document.documentElement, theme, accent);
        notifyIconUpdate();
        sendResponse({ ok: true });
        return;

      case VSC.MSG.SET_ACCENT:
        accent = VSC.parseAccent(msg.value);
        VSC.applyTheme(document.documentElement, theme, accent);
        notifyIconUpdate();
        sendResponse({ ok: true });
        return;
    }
  });

  /** Ask the background SW to redraw the toolbar icon for THIS tab. */
  function notifyIconUpdate() {
    try {
      chrome.runtime
        .sendMessage({ type: VSC.MSG.UPDATE_ICON, theme, accent })
        .catch(() => {}); // SW may not be awake yet — fine, it'll catch up
    } catch (_) {
      /* extension context invalidated (e.g. on reload) — ignore */
    }
  }

  function init() {
    observeDom();
    listenRateChange();
    listenKeys();
    if (getVideo()) ensureUI();
  }

  /** Build the overlay lazily — only once, and only on pages with a video. */
  function ensureUI() {
    if (VSCApp.Overlay.isReady()) return;
    VSCApp.Overlay.init({
      initialSpeed: currentSpeed,
      initialAutoSkip: autoSkip,
      onChangeSpeed: changeSpeed,
      onSetSpeed: setSpeed,
      onToggleAutoSkip: toggleAutoSkip,
    });
    applySpeed();
  }

  function getVideo() {
    return document.querySelector("video");
  }

  function applySpeed() {
    const v = getVideo();
    if (v) v.playbackRate = currentSpeed;
    if (VSCApp.Overlay.isReady()) VSCApp.Overlay.updateSpeed(currentSpeed);
  }

  /* ── Shared DOM observer ──
     Drives BOTH video detection (so the overlay appears when the page
     swaps in a <video>) AND auto-skip. 500ms debounce keeps CPU low on
     mutation-heavy sites like YouTube.                                */
  function observeDom() {
    const skipSelector = VSC.getSkipSelectors(location.hostname).join(", ");
    let debounceTimer = null;

    const observer = new MutationObserver(() => {
      if (debounceTimer) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;

        const v = getVideo();
        if (v) {
          if (!VSCApp.Overlay.isReady()) ensureUI();
          if (v.playbackRate !== currentSpeed) v.playbackRate = currentSpeed;
        }

        if (autoSkip && skipSelector) VSCApp.AutoSkip.tryClick(skipSelector);
      }, 500);
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  /** Re-apply speed whenever any video's rate is changed externally. */
  function listenRateChange() {
    document.addEventListener(
      "ratechange",
      (e) => {
        if (e.target.tagName === "VIDEO" && e.target.playbackRate !== currentSpeed) {
          e.target.playbackRate = currentSpeed;
        }
      },
      true
    );
  }

  function listenKeys() {
    document.addEventListener("keydown", (e) => {
      if (!getVideo()) return;
      if (
        e.target.tagName === "INPUT" ||
        e.target.tagName === "TEXTAREA" ||
        e.target.isContentEditable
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
          VSCApp.Overlay.toggle();
          break;
      }
    });
  }

  function changeSpeed(delta) {
    setSpeed(Math.round((currentSpeed + delta) * 100) / 100);
  }

  function setSpeed(speed) {
    currentSpeed = VSC.clamp(speed);
    applySpeed();
    if (VSCApp.Overlay.isReady()) VSCApp.Overlay.showToast(currentSpeed);
  }

  function toggleAutoSkip() {
    autoSkip = !autoSkip;
    if (VSCApp.Overlay.isReady()) VSCApp.Overlay.updateAutoSkip(autoSkip);
  }
})();
