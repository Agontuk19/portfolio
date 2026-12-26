"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type MouseEvent } from "react";
import { DeleteDialog } from "@/components/desk/delete-dialog";
import { EditorShell } from "@/components/desk/editor-shell";
import { Field, SelectField } from "@/components/desk/field";
import { PILL, QUIET } from "@/components/desk/pills";
import { Scaled } from "@/components/desk/scaled";
import { useDraft } from "@/components/desk/use-draft";
import { NOT_SENT } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { RoleCard } from "../experience-page";
import { RoleSummary } from "../experience-section";
import { deleteExperience, saveExperience } from "./actions";
import { EventsField } from "./events-field";
import { toInput, toPreview, type ExperienceForm } from "./form-state";

const TYPES = [
  { value: "full_time", label: "Full-time job" },
  { value: "part_time", label: "Part-time job" },
  { value: "internship", label: "Internship" },
  { value: "contract", label: "Contract" },
  { value: "freelance", label: "Freelance" },
  { value: "volunteer", label: "Volunteering" },
] as const;

// Two columns on a tablet. These take both.
const WIDE = "md:col-span-2 lg:col-span-1";
const SAVED = "Saved. The live page is updated.";

/** Saving a new role moves to its own page, which starts with a fresh editor. */
let arrival: string | null = null;

/** The preview's events can be opened, but its links lead nowhere. */
function stayHere(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("a")) event.preventDefault();
}

export function ExperienceEditor({
  id,
  initial,
}: Readonly<{ id: string | null; initial: ExperienceForm }>) {
  const router = useRouter();
  const draft = useDraft(initial, arrival !== null && arrival === id ? SAVED : "");
  const [isPending, startTransition] = useTransition();
  const confirmation = useRef<HTMLDialogElement>(null);
  const { value: form, errors } = draft;

  useEffect(() => {
    arrival = null;
  }, []);

  const change = (part: Partial<ExperienceForm>) => {
    draft.change((current) => ({ ...current, ...part }));
  };

  function save() {
    startTransition(async () => {
      const result = await saveExperience(id, toInput(form)).catch(() => NOT_SENT);
      if (!result.ok) {
        draft.fail(result);
        return;
      }
      draft.succeed(form, id === null ? "" : SAVED);
      if (id === null) {
        arrival = result.id;
        startTransition(() => {
          router.replace(`/admin/experience/${result.id}`);
        });
      }
    });
  }

  const preview = toPreview(form);
  return (
    <>
      <EditorShell
        title={id === null ? "New role" : "Edit role"}
        back={{ href: "/admin/experience", label: "All experience" }}
        isChanged={draft.isChanged}
        notice={draft.notice}
        failure={draft.failure}
        actions={
          <button
            type="button"
            disabled={isPending || (id !== null && !draft.isChanged)}
            onClick={save}
            className={cn(PILL, "bg-sand text-ink hover:bg-cream")}
          >
            {isPending ? "Saving…" : id === null ? "Add to the site" : "Save changes"}
          </button>
        }
        preview={
          <div onClickCapture={stayHere}>
            <h2 className="text-slate text-lg font-medium">On the experience page</h2>
            <Scaled className="mt-3 lg:[--scale:0.5] xl:[--scale:0.85]">
              <ul>
                <RoleCard role={preview} minor={form.type === "volunteer"} />
              </ul>
            </Scaled>
            <h2 className="text-slate mt-10 text-lg font-medium">On the home page</h2>
            <Scaled className="mt-3 lg:[--scale:0.5] xl:[--scale:0.85]">
              <ul className="bg-steel rounded-[22px] p-6 md:p-9">
                <RoleSummary role={preview} />
              </ul>
            </Scaled>
          </div>
        }
      >
        <div className="mt-6 grid grid-cols-1 items-start gap-5 md:mt-8 md:grid-cols-2 md:gap-x-7 lg:grid-cols-1">
          <Field
            label="Role"
            maxLength={160}
            error={errors.role}
            value={form.role}
            onChange={(role) => {
              change({ role });
            }}
          />
          <SelectField
            label="Kind"
            hint="Volunteering has its own part, below paid work."
            choices={TYPES}
            error={errors.employment_type}
            value={form.type}
            onChange={(type) => {
              change({ type });
            }}
          />
          <div className={WIDE}>
            <Field
              label="Organization"
              maxLength={160}
              error={errors.organization}
              value={form.organization}
              onChange={(organization) => {
                change({ organization });
              }}
            />
          </div>
          <Field
            label="Its website"
            type="url"
            error={errors.organization_url}
            value={form.organizationUrl}
            onChange={(organizationUrl) => {
              change({ organizationUrl });
            }}
          />
          <Field
            label="Location"
            maxLength={120}
            error={errors.location}
            value={form.location}
            onChange={(location) => {
              change({ location });
            }}
          />
          <div className={cn(WIDE, "grid grid-cols-2 items-start gap-4")}>
            <Field
              label="Started"
              type="date"
              error={errors.started_on}
              value={form.startedOn}
              onChange={(startedOn) => {
                change({ startedOn });
              }}
            />
            <Field
              label="Ended"
              type="date"
              hint="Empty while current."
              error={errors.ended_on}
              value={form.endedOn}
              onChange={(endedOn) => {
                change({ endedOn });
              }}
            />
          </div>
          <div className={WIDE}>
            <Field
              label="Description"
              hint="Start a line with - for a list."
              rows={4}
              maxLength={5000}
              error={errors.description_markdown}
              value={form.description}
              onChange={(description) => {
                change({ description });
              }}
            />
          </div>
          <section className={WIDE} aria-labelledby="events-title">
            <h2 id="events-title" className="mt-6 mb-4 text-2xl font-bold tracking-[-0.02em]">
              Events
            </h2>
            <EventsField
              events={form.events}
              errors={errors}
              onChange={(next) => {
                draft.change((current) => ({ ...current, events: next(current.events) }));
              }}
            />
          </section>
        </div>
        {id !== null && (
          <div className="border-line mt-10 border-t pt-5">
            <button
              type="button"
              onClick={() => confirmation.current?.showModal()}
              className={cn(QUIET, "text-mist")}
            >
              Delete role
            </button>
          </div>
        )}
      </EditorShell>
      <DeleteDialog
        ref={confirmation}
        name={draft.saved.role}
        note="The role and its events are gone for good, here and on the site."
        onDelete={async () => {
          // Nothing comes back when it worked: the list opens instead.
          const refusal = id === null ? undefined : await deleteExperience(id);
          if (refusal) draft.fail(refusal);
        }}
      />
    </>
  );
}
