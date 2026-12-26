import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Markdown } from "./markdown";

test("renders headings, lists and tables", () => {
  render(<Markdown>{"## Results\n\n- one\n\n| a | b |\n| - | - |\n| 1 | 2 |"}</Markdown>);

  expect(screen.getByRole("heading", { level: 2, name: "Results" })).toBeDefined();
  expect(screen.getByRole("listitem").textContent).toBe("one");
  expect(screen.getByRole("table")).toBeDefined();
});

test("never renders raw HTML", () => {
  const { container } = render(
    <Markdown>{"<script>alert(1)</script>\n\n<b>bold</b> text"}</Markdown>,
  );

  expect(container.querySelector("script")).toBeNull();
  expect(container.querySelector("b")).toBeNull();
});

test("removes script links", () => {
  render(<Markdown>{"[click](javascript:alert(1))"}</Markdown>);

  expect(screen.getByText("click").getAttribute("href")).toBe("");
});

test("shows an image's description instead of loading it from elsewhere", () => {
  const { container } = render(
    <Markdown>{"![A chart](https://elsewhere.example/x.png)"}</Markdown>,
  );

  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByText("A chart")).toBeDefined();
});
