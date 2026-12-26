import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// React finishes some work after a render has returned. Left alone, it can run once the test
// file has ended and its browser environment is gone, which fails the whole run at random.
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setImmediate(resolve));
});
