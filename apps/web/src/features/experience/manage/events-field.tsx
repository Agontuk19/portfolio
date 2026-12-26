"use client";

import { useState } from "react";
import { Field } from "@/components/desk/field";
import { PILL } from "@/components/desk/pills";
import { RowTools } from "@/components/desk/row-tools";
import { formatPeriod } from "@/lib/format";
import { moveTo, removeAt, replaceAt } from "@/lib/list";
import { cn } from "@/lib/utils";
import { emptyEvent, type EventForm } from "./form-state";
import { PhotoPicker } from "./photo-picker";

/** What was organized or done in a role: a list whose entries open to be edited. */
export function EventsField({
  events,
  errors,
  onChange,
}: Readonly<{
  events: readonly EventForm[];
  /** By path, such as "events.0.title". */
  errors: Readonly<Record<string, string>>;
  onChange: (next: (events: readonly EventForm[]) => readonly EventForm[]) => void;
}>) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div>
      <ul className="grid grid-cols-1 gap-3">
        {events.map((event, index) => {
          const path = `events.${String(index)}`;
          const hasError = Object.keys(errors).some(
            (field) => field === path || field.startsWith(`${path}.`),
          );
          const isOpen = open === event.key || hasError;
          const change = (part: Partial<EventForm>) => {
            onChange((current) => replaceAt(current, index, part));
          };
          const name = event.title || "Untitled event";
          return (
            <li key={event.key} className="border-rule rounded-[22px] border">
              <div className="flex items-center gap-2 py-2 pr-2 pl-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    setOpen(isOpen ? null : event.key);
                  }}
                  className="group/event flex min-h-13 min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <svg
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    className={cn(
                      "stroke-mist size-4 shrink-0 transition-transform duration-300",
                      isOpen && "rotate-90",
                    )}
                  >
                    <path d="M6 3l5 5-5 5" fill="none" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                  <span className="min-w-0">
                    <span className="group-hover/event:text-sand block truncate font-semibold transition-colors duration-300">
                      {name}
                    </span>
                    <span className="text-haze block truncate text-[0.9375rem]">
                      {[event.format, formatPeriod(event.startedOn, event.startedOn)]
                        .filter(Boolean)
                        .join(", ") || "No details yet"}
                    </span>
                  </span>
                </button>
                <RowTools
                  name={name}
                  index={index}
                  count={events.length}
                  onMove={(to) => {
                    onChange((current) => moveTo(current, index, to));
                  }}
                  onRemove={() => {
                    onChange((current) => removeAt(current, index));
                  }}
                />
              </div>
              {isOpen && (
                <div className="animate-rise grid grid-cols-1 gap-4 px-5 pt-2 pb-5 [animation-duration:0.35s]">
                  {errors[path] && <p className="text-sand font-medium">{errors[path]}</p>}
                  <Field
                    label="Event"
                    value={event.title}
                    maxLength={160}
                    error={errors[`${path}.title`]}
                    onChange={(title) => {
                      change({ title });
                    }}
                  />
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <Field
                      label="Kind"
                      options={["Workshop", "Seminar", "Talk", "Competition", "Panel"]}
                      value={event.format}
                      maxLength={60}
                      error={errors[`${path}.format`]}
                      onChange={(format) => {
                        change({ format });
                      }}
                    />
                    <Field
                      label="Venue"
                      value={event.venue}
                      maxLength={120}
                      onChange={(venue) => {
                        change({ venue });
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Date"
                      type="date"
                      value={event.startedOn}
                      onChange={(startedOn) => {
                        change({ startedOn });
                      }}
                    />
                    <Field
                      label="Last day"
                      type="date"
                      value={event.endedOn}
                      onChange={(endedOn) => {
                        change({ endedOn });
                      }}
                    />
                  </div>
                  <Field
                    label="What happened"
                    rows={4}
                    value={event.description}
                    maxLength={5000}
                    onChange={(description) => {
                      change({ description });
                    }}
                  />
                  <PhotoPicker
                    photos={event.photos}
                    onChange={(photos) => {
                      change({ photos });
                    }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => {
          const key = crypto.randomUUID();
          onChange((current) => [...current, emptyEvent(key)]);
          setOpen(key);
        }}
        className={cn(PILL, "border-rule hover:border-mist mt-4 border")}
      >
        Add an event
      </button>
    </div>
  );
}
