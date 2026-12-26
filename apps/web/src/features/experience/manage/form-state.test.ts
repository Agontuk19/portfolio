import { expect, test } from "vitest";
import type { Experience } from "../data";
import { EMPTY_FORM, emptyEvent, formFrom, toInput, toPreview } from "./form-state";

const photo = { id: "p", alt_text: "On stage", width: 3, height: 2, url: "/media/p" };
const stored: Experience = {
  id: "x",
  organization: "Example Society",
  organization_url: null,
  role: "Organizer",
  employment_type: "volunteer",
  location: null,
  started_on: "2026-01-01",
  ended_on: null,
  description_markdown: null,
  events: [
    {
      title: "Talk",
      format: "Seminar",
      venue: null,
      started_on: "2026-02-01",
      ended_on: null,
      description_markdown: "Words.",
      photos: [photo],
    },
  ],
};

test("a stored role is previewed as it is and sent with its photos", () => {
  const form = formFrom(stored);

  expect(toPreview(form)).toEqual({ ...stored, id: "" });
  expect(toInput(form)).toMatchObject({
    started_on: "2026-01-01",
    ended_on: null,
    events: [{ title: "Talk", photo_ids: ["p"] }],
  });
});

test("an empty form has a preview", () => {
  const preview = toPreview({ ...EMPTY_FORM, events: [emptyEvent("k")] });

  expect(preview.role).toBe("Untitled role");
  expect(preview.events[0]?.title).toBe("Untitled event");
});
