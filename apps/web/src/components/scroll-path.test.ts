import { describe, expect, it } from "vitest";
import { pathFor, progressFor, threadFor } from "./scroll-path";

describe("pathFor", () => {
  const layout = { width: 1280, height: 600, room: 150, end: { x: 32, y: 260 } };

  it("starts at the centre of the top edge, where the hero's line ends", () => {
    expect(pathFor(layout)).toMatch(/^M640\.0 0C/);
  });

  it("ends beside the section heading", () => {
    expect(pathFor(layout).endsWith("L32.0 260.0")).toBe(true);
  });
});

describe("threadFor", () => {
  const thread = threadFor({ width: 1000, height: 500, end: { x: 32, y: 640 } });

  it("starts at the centre, where the curve above it ends", () => {
    expect(thread).toMatch(/^M500\.0 0C/);
  });

  it("runs on past its own section to the next heading", () => {
    expect(thread.endsWith("L32.0 640.0")).toBe(true);
  });
});

describe("progressFor", () => {
  it("shows nothing before the room reaches the screen", () => {
    expect(progressFor(900, 260, 800)).toBe(0);
  });

  it("grows as the visitor scrolls", () => {
    expect(progressFor(400, 260, 800)).toBeCloseTo(400 / 580);
  });

  it("is complete once the end is well up the screen", () => {
    expect(progressFor(-200, 260, 800)).toBe(1);
  });
});
