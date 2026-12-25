import { describe, expect, it } from "vitest";
import { splitTitle } from "./title";

describe("splitTitle", () => {
  it("separates the name from the topic at the first colon", () => {
    expect(splitTitle("ExampleNet: A Study: Part One")).toEqual({
      name: "ExampleNet",
      topic: "A Study: Part One",
    });
  });

  it("keeps a title without a topic whole", () => {
    expect(splitTitle("A Study of Nothing")).toEqual({ name: "A Study of Nothing", topic: null });
    expect(splitTitle("Ratios of 1:2")).toEqual({ name: "Ratios of 1:2", topic: null });
  });
});
