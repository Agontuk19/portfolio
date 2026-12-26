import { describe, expect, it } from "vitest";
import { aboutMarkdown, aboutParts } from "./about-text";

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

describe("aboutMarkdown", () => {
  it("writes parts that are read back as they were", () => {
    const parts = {
      lead: "First.",
      facets: [
        { title: "One", text: "Second.\nStill second." },
        { title: null, text: "Third." },
      ],
      belief: "Closing\nthought.",
    };

    expect(aboutParts(aboutMarkdown(parts))).toEqual(parts);
  });

  it("keeps a part in one piece and leaves out empty ones", () => {
    expect(
      aboutMarkdown({ lead: "A.\n\nB.", facets: [{ title: " ", text: "" }], belief: "" }),
    ).toBe("A.\nB.");
  });
});

it("marks inside a part do not start another one", () => {
  const parts = {
    lead: "> Lead\n\n# more",
    facets: [{ title: "One\nline", text: "## First\n\n> second #3" }],
    belief: "A quote",
  };

  expect(aboutParts(aboutMarkdown(parts))).toEqual({
    lead: "Lead\nmore",
    facets: [{ title: "One line", text: "First\nsecond #3" }],
    belief: "A quote",
  });
});
