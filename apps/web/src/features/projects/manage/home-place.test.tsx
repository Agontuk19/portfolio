import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { HomePlace } from "./home-place";

const toggle = () => screen.getByRole<HTMLInputElement>("switch");

afterEach(cleanup);

test("a fourth project cannot be added, and the note names the three", () => {
  render(<HomePlace checked={false} others={["One", "Two", "Three"]} onChange={vi.fn()} />);

  expect(toggle().disabled).toBe(true);
  expect(screen.getByText(/taken by One, Two, and Three/)).toBeTruthy();
});

test("a project that has a place can always give it up", () => {
  const onChange = vi.fn();
  render(<HomePlace checked others={["One", "Two"]} onChange={onChange} />);

  expect(screen.getByText("3 of 3 places taken.")).toBeTruthy();
  fireEvent.click(toggle());
  expect(onChange).toHaveBeenCalledWith(false);
});
