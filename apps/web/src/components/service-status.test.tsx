import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ServiceStatus } from "./service-status";

afterEach(cleanup);

test.each([
  { available: true, message: "All systems are available." },
  { available: false, message: "Some systems are temporarily unavailable." },
])("announces that availability is $available", ({ available, message }) => {
  render(<ServiceStatus available={available} />);

  expect(screen.getByRole("status").textContent).toBe(message);
});
