import { describe, expect, it } from "vitest";
import { within } from "./use-lean";

describe("within", () => {
  const box = { left: 100, top: 50, width: 400, height: 200 };

  it("gives the pointer's place as a share of the box", () => {
    expect(within(box, 200, 150)).toEqual({ x: 0.25, y: 0.5 });
  });

  it("is null outside the box, or when the box has no size", () => {
    expect(within(box, 99, 150)).toBeNull();
    expect(within(box, 200, 251)).toBeNull();
    expect(within({ ...box, width: 0 }, 100, 50)).toBeNull();
  });
});
