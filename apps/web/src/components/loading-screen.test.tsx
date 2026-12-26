import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LoadingScreen } from "./loading-screen";

const route = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

const LINKS = [
  { name: "Projects", href: "/projects" },
  { name: "Contact", href: "/#contact" },
  { name: "Photo", href: "/media/1" },
  { name: "Elsewhere", href: "https://example.org/" },
  { name: "New tab", href: "/skills", target: "_blank" },
];
const view = () => (
  <>
    {LINKS.map(({ name, ...link }) => (
      <a key={name} {...link}>
        {name}
      </a>
    ))}
    <LoadingScreen />
  </>
);
const state = () => document.querySelector(".screen")?.getAttribute("data-state");
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const open = async () => {
  await pass(1);
  await pass(1300);
};
const click = (name: string, options = {}) => fireEvent.click(screen.getByText(name), options);

beforeEach(() => {
  route.path = "/";
  vi.useFakeTimers();
  // jsdom does not animate.
  Element.prototype.getAnimations = () => [];
  // jsdom cannot open pages, and says so.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("covers the opening until the page has loaded", async () => {
  render(view());
  expect(state()).toBe("opening");

  // jsdom is loaded, and has no animation to wait for.
  await pass(1);
  expect(state()).toBe("leaving");
  await pass(1300);

  expect(state()).toBe("gone");
});

test("appears only when the next page takes long, and leaves when it is there", async () => {
  const { rerender } = render(view());
  await open();

  click("Projects");
  await pass(300);
  expect(state()).toBe("gone");
  await pass(200);
  expect(state()).toBe("waiting");

  route.path = "/projects";
  rerender(view());
  expect(state()).toBe("leaving");
  await pass(1300);
  expect(state()).toBe("gone");
  await pass(20_000);
  expect(state()).toBe("gone");
});

test("a page that never comes does not block the site", async () => {
  render(view());
  await open();

  click("Projects");
  await pass(10_000);

  expect(state()).toBe("gone");
});

test.each([
  ["Contact", {}],
  ["Photo", {}],
  ["Elsewhere", {}],
  ["New tab", {}],
  ["Projects", { metaKey: true }],
])("%s with %o is no reason to wait", async (name, options) => {
  render(view());
  await open();

  click(name, options);
  await pass(1000);

  expect(state()).toBe("gone");
});
