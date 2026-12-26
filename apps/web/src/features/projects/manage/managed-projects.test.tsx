import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ManagedProjectItem } from "./data";
import { ManagedProjects } from "./managed-projects";

function project(title: string, changes: Partial<ManagedProjectItem> = {}): ManagedProjectItem {
  return {
    id: title,
    slug: title,
    title,
    area: null,
    status: "published",
    published_at: null,
    updated_at: "2026-12-26T00:00:00Z",
    is_featured: false,
    sort_order: 0,
    cover: null,
    ...changes,
  };
}

function titlesUnder(heading: RegExp): (string | null)[] {
  const section = screen.getByRole("heading", { name: heading }).closest("section");
  if (!section) throw new Error("The heading has no section.");
  return within(section)
    .getAllByRole("link")
    .map((link) => link.textContent);
}

test("groups projects by where visitors find them", () => {
  const featured = ["a", "b", "c", "d"].map((title) => project(title, { is_featured: true }));
  render(
    <ManagedProjects projects={[...featured, project("e"), project("f", { status: "draft" })]} />,
  );

  expect(titlesUnder(/Drafts/)).toEqual(["f"]);
  expect(titlesUnder(/On the home page/)).toEqual(["a", "b", "c"]);
  // The home page has room for three, so the fourth is only here.
  expect(titlesUnder(/On the projects page/)).toEqual(["d", "e"]);
});

test("an empty dashboard says how to begin", () => {
  render(<ManagedProjects projects={[]} />);

  expect(screen.getByText(/Nothing here yet/)).toBeTruthy();
});
