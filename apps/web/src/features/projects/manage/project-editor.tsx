"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DeleteDialog } from "@/components/desk/delete-dialog";
import { EditorShell } from "@/components/desk/editor-shell";
import { Field } from "@/components/desk/field";
import { PILL, QUIET } from "@/components/desk/pills";
import { Scaled } from "@/components/desk/scaled";
import { useDraft } from "@/components/desk/use-draft";
import type { Schemas } from "@/lib/api/load";
import { NOT_SENT } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { ProjectCard } from "../project-card";
import { ProjectDetail } from "../project-detail";
import { deleteProject, saveProject, type Intent } from "./actions";
import { CoverPicker } from "./cover-picker";
import { toInput, toPreview, type ProjectForm } from "./form-state";
import { HomePlace } from "./home-place";
import { SkillPicker } from "./skill-picker";
import { slugFrom } from "./slug";
import { StatusMark } from "./status-mark";

/** The fields that hold plain text. */
type TextField = {
  [Name in keyof ProjectForm]: ProjectForm[Name] extends string ? Name : never;
}[keyof ProjectForm];

type EditorProps = Readonly<{
  /** Absent for a project that has not been saved yet. */
  id: string | null;
  initial: ProjectForm;
  status: "draft" | "published";
  /** A web address that has been public never changes. */
  slugLocked: boolean;
  skills: readonly Schemas["SkillChoice"][];
  /** Areas already in use, offered while typing. */
  areas: readonly string[];
  /** Other projects that hold a place on the home page. */
  onHomePage: readonly string[];
}>;

// Two columns on a tablet. These take both.
const WIDE = "md:col-span-2 lg:col-span-1";
const GROUP = `${WIDE} mt-8 text-2xl font-bold tracking-[-0.02em]`;
/**
 * What the first save has to say. Saving a new project moves to that project's own page, which
 * starts with a fresh editor.
 */
let arrival: Readonly<{ id: string; notice: string }> | null = null;

function describe(intent: Intent, status: EditorProps["status"]): string {
  if (intent === "publish") return "Published. Visitors can see it now.";
  if (intent === "unpublish") return "Hidden from visitors.";
  return status === "published" ? "Saved. The live page is updated." : "Draft saved.";
}

export function ProjectEditor({
  id,
  initial,
  status: initialStatus,
  slugLocked: initiallyLocked,
  skills,
  areas,
  onHomePage,
}: EditorProps) {
  const router = useRouter();
  const draft = useDraft(initial, arrival?.id === id ? arrival.notice : "");
  const { value: form, errors } = draft;
  const [status, setStatus] = useState(initialStatus);
  const [slugLocked, setSlugLocked] = useState(initiallyLocked);
  const [ownSlug, setOwnSlug] = useState(id !== null);
  const [isPending, startTransition] = useTransition();
  const confirmation = useRef<HTMLDialogElement>(null);
  const isLive = status === "published";

  useEffect(() => {
    arrival = null;
  }, []);

  function change(part: Partial<ProjectForm>) {
    draft.change((current) => ({ ...current, ...part }));
  }

  function submit(intent: Intent) {
    startTransition(async () => {
      const result = await saveProject(id, toInput(form), intent).catch(() => NOT_SENT);
      if (!result.ok) {
        draft.fail(result);
        return;
      }
      setStatus(result.status);
      setSlugLocked(result.slugLocked);
      const text = describe(intent, result.status);
      draft.succeed(form, id === null ? "" : text);
      if (id === null) {
        arrival = { id: result.id, notice: text };
        // Stays pending until the project's own page is there.
        startTransition(() => {
          router.replace(`/admin/projects/${result.id}`);
        });
      }
    });
  }

  const text = (name: TextField) => ({
    value: form[name],
    onChange: (value: string) => {
      change({ [name]: value });
    },
  });
  const preview = toPreview(form, skills);

  return (
    <>
      <EditorShell
        title={id === null ? "New project" : "Edit project"}
        back={{ href: "/admin/projects", label: "All projects" }}
        status={<StatusMark status={status} />}
        isChanged={draft.isChanged}
        notice={draft.notice}
        failure={draft.failure}
        actions={
          isLive ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                submit("save");
              }}
              className={cn(PILL, "bg-sand text-ink hover:bg-cream")}
            >
              {isPending ? "Saving…" : "Save changes"}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  submit("save");
                }}
                className={cn(PILL, "border-rule hover:border-mist border")}
              >
                {isPending ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  submit("publish");
                }}
                className={cn(PILL, "bg-sand text-ink hover:bg-cream")}
              >
                Publish
              </button>
            </>
          )
        }
        preview={
          <>
            <h2 className="text-slate text-lg font-medium md:max-lg:text-center">
              On the projects page
            </h2>
            {/* Links in a preview lead nowhere yet, so nothing in it can be used. */}
            <div inert className="mt-3 max-w-[400px] md:max-lg:mx-auto">
              <ProjectCard project={preview} eager />
            </div>
            <h2 className="text-slate mt-10 text-lg font-medium md:max-lg:text-center">
              Its own page
            </h2>
            <div inert className="border-edge mt-3 overflow-hidden rounded-[14px] border">
              <Scaled className="[--scale:0.62]">
                <ProjectDetail project={preview} />
              </Scaled>
            </div>
          </>
        }
      >
        <div className="mt-6 grid grid-cols-1 items-start gap-5 md:mt-8 md:grid-cols-2 md:gap-x-7 lg:grid-cols-1">
          <div className={WIDE}>
            <Field
              label="Title"
              maxLength={160}
              error={errors.title}
              value={form.title}
              onChange={(title) => {
                change(ownSlug ? { title } : { title, slug: slugFrom(title) });
              }}
            />
          </div>
          <div className="grid gap-5">
            <Field
              label="Summary"
              hint="One or two sentences for the project card."
              rows={3}
              maxLength={400}
              error={errors.summary}
              {...text("summary")}
            />
            <Field
              label="Area"
              hint="Projects are grouped by area."
              options={areas}
              maxLength={60}
              error={errors.area}
              {...text("area")}
            />
          </div>
          <CoverPicker
            transitionName={`cover-${id ?? "new"}`}
            cover={form.cover}
            onChange={(cover) => {
              change({ cover });
            }}
          />
          <h2 className={GROUP}>The story</h2>
          <div className={WIDE}>
            <Field
              label="Story"
              hint="Start a line with ## for a heading, or with - for a list."
              rows={14}
              maxLength={100_000}
              error={errors.body_markdown}
              {...text("body")}
            />
          </div>
          <div className={WIDE}>
            <SkillPicker
              skills={skills}
              chosen={form.skillIds}
              onChange={(skillIds) => {
                change({ skillIds });
              }}
            />
          </div>
          <h2 className={GROUP}>The details</h2>
          <Field label="Your role" maxLength={120} error={errors.role} {...text("role")} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Started" type="date" error={errors.started_on} {...text("startedOn")} />
            <Field label="Finished" type="date" error={errors.ended_on} {...text("endedOn")} />
          </div>
          <Field
            label="Source code link"
            type="url"
            error={errors.repository_url}
            {...text("repositoryUrl")}
          />
          <Field label="Live demo link" type="url" error={errors.demo_url} {...text("demoUrl")} />
          <h2 className={GROUP}>Where it shows</h2>
          <Field
            label="Web address"
            hint={
              slugLocked
                ? "This stays the same, so links to the project keep working."
                : `The page will be at /projects/${form.slug || "…"}`
            }
            readOnly={slugLocked}
            maxLength={120}
            error={errors.slug}
            value={form.slug}
            onChange={(slug) => {
              setOwnSlug(true);
              change({ slug });
            }}
          />
          <Field
            label="Position"
            hint="Lower numbers come first."
            type="number"
            error={errors.sort_order}
            {...text("position")}
          />
          <div className={WIDE}>
            <HomePlace
              checked={form.isFeatured}
              others={onHomePage}
              error={errors.is_featured}
              onChange={(isFeatured) => {
                change({ isFeatured });
              }}
            />
          </div>
        </div>
        {id !== null && (
          <div className="border-line mt-10 flex gap-7 border-t pt-5">
            {isLive && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  submit("unpublish");
                }}
                className={QUIET}
              >
                Hide from visitors
              </button>
            )}
            <button
              type="button"
              onClick={() => confirmation.current?.showModal()}
              className={cn(QUIET, "text-mist")}
            >
              Delete project
            </button>
          </div>
        )}
      </EditorShell>
      <DeleteDialog
        ref={confirmation}
        name={draft.saved.title}
        note="The project and its text are gone for good. To only take it off the site, hide it instead."
        onDelete={async () => {
          // Nothing comes back when it worked: the list opens instead.
          const refusal = id === null ? undefined : await deleteProject(id);
          if (refusal) draft.fail(refusal);
        }}
      />
    </>
  );
}
