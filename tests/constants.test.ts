import { test } from "node:test";
import assert from "node:assert/strict";
import { VSC } from "../constants.ts";

test("clamp respects MIN_SPEED and MAX_SPEED", () => {
  assert.equal(VSC.clamp(0), VSC.MIN_SPEED);
  assert.equal(VSC.clamp(10), VSC.MAX_SPEED);
  assert.equal(VSC.clamp(2), 2);
  assert.equal(VSC.clamp(VSC.MIN_SPEED), VSC.MIN_SPEED);
  assert.equal(VSC.clamp(VSC.MAX_SPEED), VSC.MAX_SPEED);
});

test("parseSpeed returns DEFAULT_SPEED for non-numeric / NaN / undefined", () => {
  assert.equal(VSC.parseSpeed(undefined), VSC.DEFAULT_SPEED);
  assert.equal(VSC.parseSpeed(null), VSC.DEFAULT_SPEED);
  assert.equal(VSC.parseSpeed("not a number"), VSC.DEFAULT_SPEED);
  assert.equal(VSC.parseSpeed(NaN), VSC.DEFAULT_SPEED);
  assert.equal(VSC.parseSpeed(""), VSC.DEFAULT_SPEED);
});

test("parseSpeed clamps out-of-range numbers", () => {
  assert.equal(VSC.parseSpeed(-1), VSC.MIN_SPEED);
  assert.equal(VSC.parseSpeed(999), VSC.MAX_SPEED);
  assert.equal(VSC.parseSpeed("2.5"), 2.5);
});

test("formatSpeed renders integers without decimals and trims trailing zeros", () => {
  assert.equal(VSC.formatSpeed(1), "1");
  assert.equal(VSC.formatSpeed(2), "2");
  assert.equal(VSC.formatSpeed(1.5), "1.5");
  assert.equal(VSC.formatSpeed(1.25), "1.25");
  assert.equal(VSC.formatSpeed(0.5), "0.5");
});

test("VSC constants shape", () => {
  assert.ok(Array.isArray(VSC.PRESETS));
  assert.ok(VSC.PRESETS.length > 0);
  assert.equal(typeof VSC.DEFAULT_SPEED, "number");
  assert.equal(typeof VSC.DEFAULT_THEME, "string");
  assert.equal(typeof VSC.DEFAULT_ACCENT, "string");
  assert.ok(Array.isArray(VSC.CATPPUCCIN_ACCENTS));
  assert.ok(VSC.CATPPUCCIN_ACCENTS.length === 14);
  assert.equal(typeof VSC.MSG.GET_STATE, "string");
  assert.equal(typeof VSC.MSG.SET_SPEED, "string");
});

test("VSC is frozen — constants cannot be mutated at runtime", () => {
  assert.throws(() => {
    "use strict";
    // @ts-expect-error — intentional mutation attempt to verify freeze
    VSC.MIN_SPEED = 999;
  });
});
