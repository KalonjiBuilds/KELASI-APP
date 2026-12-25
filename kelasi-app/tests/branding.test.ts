import assert from "node:assert/strict";
import test from "node:test";
import { isHexColor, readableTextColor } from "../lib/branding";
import { hexToRgb } from "../lib/pdf-branding";

test("branding validates hex colors and chooses readable text on the brand", () => {
  assert.equal(isHexColor("#123abc"), true);
  assert.equal(isHexColor("123abc"), false);
  assert.equal(readableTextColor("#12307e"), "#ffffff");
  assert.equal(readableTextColor("#f5e6a0"), "#111827");
  assert.equal(readableTextColor("invalid"), "#ffffff");
});

test("PDF branding converts school colors to RGB channels", () => {
  assert.deepEqual(hexToRgb("#12a0ff"), [18, 160, 255]);
});
