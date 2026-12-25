import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RotatingRoles } from "./rotating-roles";

const ROLES = ["First role", "Second role", "Third role"];

function preferReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("RotatingRoles", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives screen readers every role at once", () => {
    preferReducedMotion(false);
    render(<RotatingRoles roles={ROLES} />);

    expect(screen.getByText("First role, Second role, Third role").className).toBe("sr-only");
  });

  // Each letter's next step is its own timer, so time moves in small steps.
  const run = (ms: number) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 40) {
      act(() => {
        vi.advanceTimersByTime(40);
      });
    }
  };

  const shown = (container: HTMLElement) =>
    container.querySelector("[data-role]")?.textContent.replaceAll("\u00a0", " ");

  it("shows one role at a time and moves on, wrapping at the end", () => {
    preferReducedMotion(false);
    const { container } = render(<RotatingRoles roles={ROLES} />);

    expect(shown(container)).toBe("First role");
    // Halfway between changes, once every letter of the new role has settled.
    run(3200 + 1600);
    expect(shown(container)).toBe("Second role");
    run(3200);
    expect(shown(container)).toBe("Third role");
    run(3200);
    expect(shown(container)).toBe("First role");
  });

  it("decodes a new role through glyphs before it settles", () => {
    preferReducedMotion(false);
    const { container } = render(<RotatingRoles roles={ROLES} />);

    act(() => {
      vi.advanceTimersByTime(3200);
    });

    expect(shown(container)).not.toBe("Second role");
    expect(container.querySelector("[data-role]")?.getAttribute("data-role")).toBe("Second role");
  });

  it("holds still for visitors who ask for reduced motion", () => {
    preferReducedMotion(true);
    const { container } = render(<RotatingRoles roles={ROLES} />);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(container.querySelector("[data-role]")).toBeNull();
    expect(screen.getByText("First role / Second role / Third role")).toBeDefined();
  });

  it("renders nothing without roles", () => {
    preferReducedMotion(false);
    const { container } = render(<RotatingRoles roles={[]} />);

    expect(container.childElementCount).toBe(0);
  });
});
