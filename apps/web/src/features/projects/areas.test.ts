import { describe, expect, it } from "vitest";
import { areasOf, areaSlug } from "./areas";

describe("areaSlug", () => {
  it("makes a name safe for the address", () => {
    expect(areaSlug("NLP/LLMs")).toBe("nlp-llms");
    expect(areaSlug("  Computer Vision ")).toBe("computer-vision");
  });

  it("keeps names in other scripts apart", () => {
    expect(areaSlug("বাংলা ভাষা")).toBe("বাংলা-ভাষা");
  });
});

describe("areasOf", () => {
  it("counts each area once, in the order it first appears", () => {
    const projects = [{ area: "Web" }, { area: null }, { area: "Vision" }, { area: "Web" }];

    expect(areasOf(projects)).toEqual([
      { slug: "web", name: "Web", count: 2 },
      { slug: "vision", name: "Vision", count: 1 },
    ]);
  });

  it("is empty when no project names an area", () => {
    expect(areasOf([{ area: null }])).toEqual([]);
  });
});
