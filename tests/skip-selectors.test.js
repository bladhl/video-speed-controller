const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadVSC } = require("./load-constants");

const VSC = loadVSC();

test("getSkipSelectors returns empty array for unknown hosts", () => {
  // Arrays come from inside the vm sandbox (different Array prototype),
  // so compare by length rather than deepEqual against a main-context [].
  assert.equal(VSC.getSkipSelectors("example.com").length, 0);
  assert.equal(VSC.getSkipSelectors("github.com").length, 0);
  assert.equal(VSC.getSkipSelectors("").length, 0);
});

test("getSkipSelectors matches Netflix hostnames", () => {
  const s = VSC.getSkipSelectors("www.netflix.com");
  assert.ok(s.length > 0);
  assert.ok(s.includes("[data-uia='player-skip-intro']"));
});

test("getSkipSelectors matches YouTube hostnames (including subdomains)", () => {
  assert.ok(VSC.getSkipSelectors("www.youtube.com").length > 0);
  assert.ok(VSC.getSkipSelectors("m.youtube.com").length > 0);
  assert.ok(VSC.getSkipSelectors("music.youtube.com").length > 0);
});

test("getSkipSelectors is case-insensitive on the hostname", () => {
  const a = VSC.getSkipSelectors("WWW.NETFLIX.COM");
  const b = VSC.getSkipSelectors("www.netflix.com");
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    assert.equal(a[i], b[i]);
  }
});

/* ── Regression tests ────────────────────────────────────────────
   The YouTube auto-skip selectors MUST NOT include end-card, up-next,
   or recommendation overlays. Clicking those navigates to another
   video, which re-renders the overlay and causes an infinite
   navigation loop (reported 2026-04-21).                           */

test("YouTube selectors do not include end-card / up-next navigation overlays (regression)", () => {
  const selectors = VSC.getSkipSelectors("www.youtube.com");
  const forbidden = [
    ".ytp-ce-element",
    ".ytp-ce-covering-overlay",
    ".ytp-ce-expanding-overlay",
    ".ytp-cards-teaser",
    ".ytp-upnext",
    ".ytp-endscreen-content",
  ];
  for (const bad of forbidden) {
    const hit = selectors.some((s) => s.includes(bad));
    assert.equal(hit, false, `YouTube selectors must not contain "${bad}" — it navigates instead of skipping`);
  }
});

test("YouTube selectors only target ad-skip buttons", () => {
  const selectors = VSC.getSkipSelectors("www.youtube.com");
  // Every selector should reference the ad-skip button family
  for (const s of selectors) {
    assert.match(s, /\.ytp-(ad-skip|skip-ad)/, `selector "${s}" is not an ad-skip button`);
  }
});

test("each host's selectors are syntactically joinable for querySelector", () => {
  for (const host of ["www.netflix.com", "www.youtube.com", "primevideo.com", "disneyplus.com", "crunchyroll.com"]) {
    const selectors = VSC.getSkipSelectors(host);
    if (selectors.length === 0) continue;
    // join(", ") must produce a non-empty string with no double commas
    const joined = selectors.join(", ");
    assert.ok(joined.length > 0);
    assert.doesNotMatch(joined, /,\s*,/);
    assert.doesNotMatch(joined, /^\s*,/);
    assert.doesNotMatch(joined, /,\s*$/);
  }
});
