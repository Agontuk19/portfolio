import { describe, expect, it } from "vitest";
import { groupLinks, mainLinks, siteOf } from "./footer-links";

const github = { label: "GitHub", url: "https://github.com/example" };
const youtube = { label: "YouTube", url: "https://www.youtube.com/@example" };
const forum = { label: "Forum", url: "https://forum.example.com/sam" };

describe("footer links", () => {
  it("groups links, keeps unknown sites, and leaves out empty groups", () => {
    expect(groupLinks([forum, youtube, github])).toEqual([
      { name: "Professional", links: [github] },
      { name: "Social", links: [youtube] },
      { name: "Elsewhere", links: [forum] },
    ]);
  });

  it("keeps only the main links for the other pages", () => {
    expect(mainLinks([youtube, github, forum])).toEqual([github]);
  });

  it("does not take a lookalike address for a known site", () => {
    expect(siteOf("https://github.com.example.org/sam").mark).toBeUndefined();
  });
});
