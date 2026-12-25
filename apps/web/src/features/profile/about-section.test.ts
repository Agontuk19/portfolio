import { describe, expect, it } from "vitest";
import { aboutParts } from "./about-section";

describe("aboutParts", () => {
  it("leads with the first paragraph, names each facet and closes with the quote", () => {
    const parts = aboutParts(
      "First.\n\n### One\n\nSecond.\n\n### Two\nThird.\n\n> Closing\n> thought.\n",
    );

    expect(parts).toEqual({
      lead: "First.",
      facets: [
        { title: "One", text: "Second." },
        { title: "Two", text: "Third." },
      ],
      belief: "Closing\nthought.",
    });
  });

  it("keeps a paragraph without a heading as an unnamed facet", () => {
    expect(aboutParts("First.\n\nSecond.").facets).toEqual([{ title: null, text: "Second." }]);
  });

  it("has no facets or closing line when there is one paragraph", () => {
    expect(aboutParts("Only one paragraph.")).toEqual({
      lead: "Only one paragraph.",
      facets: [],
      belief: null,
    });
  });
});
