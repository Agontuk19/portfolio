import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Hero } from "./hero";

afterEach(cleanup);

it("welcomes without introducing anyone while there is no profile", () => {
  render(<Hero profile={null} workHref={null} />);
  expect(screen.getByRole("heading", { level: 1, name: "Welcome" })).toBeDefined();
  expect(screen.queryByText(/^Hi/)).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});
