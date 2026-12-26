import type { StoredImage } from "@/components/desk/upload";
import type { Schemas } from "@/lib/api/load";
import type { Experience } from "../data";

export type EventForm = Readonly<{
  /** Names the event while editing. It is not stored. */
  key: string;
  title: string;
  format: string;
  venue: string;
  startedOn: string;
  endedOn: string;
  description: string;
  photos: readonly StoredImage[];
}>;

/** What the editor holds. Text fields are never null, because inputs are not. */
export type ExperienceForm = Readonly<{
  organization: string;
  organizationUrl: string;
  role: string;
  type: Schemas["ExperienceInput"]["employment_type"];
  location: string;
  startedOn: string;
  endedOn: string;
  description: string;
  events: readonly EventForm[];
}>;

export const emptyEvent = (key: string): EventForm => ({
  key,
  title: "",
  format: "",
  venue: "",
  startedOn: "",
  endedOn: "",
  description: "",
  photos: [],
});

export const EMPTY_FORM: ExperienceForm = {
  organization: "",
  organizationUrl: "",
  role: "",
  type: "full_time",
  location: "",
  startedOn: "",
  endedOn: "",
  description: "",
  events: [],
};

export function formFrom(experience: Experience): ExperienceForm {
  return {
    organization: experience.organization,
    organizationUrl: experience.organization_url ?? "",
    role: experience.role,
    type: experience.employment_type,
    location: experience.location ?? "",
    startedOn: experience.started_on,
    endedOn: experience.ended_on ?? "",
    description: experience.description_markdown ?? "",
    events: experience.events.map((event, index) => ({
      key: String(index),
      title: event.title,
      format: event.format,
      venue: event.venue ?? "",
      startedOn: event.started_on ?? "",
      endedOn: event.ended_on ?? "",
      description: event.description_markdown ?? "",
      photos: event.photos,
    })),
  };
}

/** What the API receives. It turns blank optional text into "none" itself, except for dates. */
export function toInput(form: ExperienceForm): Schemas["ExperienceInput"] {
  return {
    organization: form.organization,
    organization_url: form.organizationUrl,
    role: form.role,
    employment_type: form.type,
    location: form.location,
    started_on: form.startedOn,
    ended_on: form.endedOn || null,
    description_markdown: form.description,
    events: form.events.map((event) => ({
      title: event.title,
      format: event.format,
      venue: event.venue,
      started_on: event.startedOn || null,
      ended_on: event.endedOn || null,
      description_markdown: event.description,
      photo_ids: event.photos.map(({ id }) => id),
    })),
  };
}

/** The role as visitors would get it, for the preview. */
export function toPreview(form: ExperienceForm): Experience {
  return {
    id: "",
    organization: form.organization || "The organization",
    organization_url: form.organizationUrl || null,
    role: form.role || "Untitled role",
    employment_type: form.type,
    location: form.location || null,
    // Without a start there is no period to show yet.
    started_on: form.startedOn,
    ended_on: form.endedOn || null,
    description_markdown: form.description || null,
    events: form.events.map((event) => ({
      title: event.title || "Untitled event",
      format: event.format,
      venue: event.venue || null,
      started_on: event.startedOn || null,
      ended_on: event.endedOn || null,
      description_markdown: event.description || null,
      photos: [...event.photos],
    })),
  };
}
