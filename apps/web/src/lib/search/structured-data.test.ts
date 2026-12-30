import { expect, test } from "vitest";
import { asScript } from "./structured-data";

test("content cannot close the script it is placed in", () => {
  const data = { name: "</script><script>alert(1)</script>" };

  const text = asScript(data);

  expect(text).not.toContain("<");
  expect(JSON.parse(text)).toEqual(data);
});
