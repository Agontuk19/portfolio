"use client";

import { useTransition } from "react";
import { Field } from "@/components/desk/field";
import { SectionEditor } from "@/components/desk/section-editor";
import { useDraft } from "@/components/desk/use-draft";
import type { Schemas } from "@/lib/api/load";
import { NOT_SENT } from "@/lib/api/save-result";
import { replaceAt } from "@/lib/list";
import { ResearchCard } from "../research-section";
import { joinTitle, splitTitle } from "../title";
import { saveResearch } from "./actions";

type Row = Readonly<{ key: string; name: string; topic: string; status: string }>;

const STATUSES = ["Ongoing", "In review", "Accepted", "Published"] as const;

function worksOf(rows: readonly Row[]): Schemas["ResearchItem"][] {
  return rows.map(({ name, topic, status }) => ({ title: joinTitle(name, topic), status }));
}

/** Edits the research by name, topic and status, which is all that the site shows of it. */
export function ResearchEditor({ works }: Readonly<{ works: readonly Schemas["ResearchItem"][] }>) {
  const draft = useDraft<readonly Row[]>(
    works.map(({ title, status }, index) => {
      const { name, topic } = splitTitle(title);
      return { key: String(index), name, topic: topic ?? "", status };
    }),
  );
  const [isPending, startTransition] = useTransition();
  const rows = draft.value;

  return (
    <SectionEditor
      title="Research"
      isChanged={draft.isChanged}
      isPending={isPending}
      notice={draft.notice}
      failure={draft.failure}
      onSave={() => {
        startTransition(async () => {
          const result = await saveResearch(worksOf(rows)).catch(() => NOT_SENT);
          if (result.ok) draft.succeed(rows, "Saved. The live page is updated.");
          else draft.fail(result);
        });
      }}
      previewClassName="bg-fog"
      preview={
        <ul className="mx-auto grid max-w-[760px] gap-5">
          {rows.map((row) => (
            <ResearchCard
              key={row.key}
              work={{
                title: joinTitle(row.name || "Untitled study", row.topic),
                status: row.status || "Ongoing",
              }}
            />
          ))}
        </ul>
      }
    >
      {rows.length === 0 && (
        <p className="text-slate text-lg text-pretty">
          Nothing here, so the site leaves the Research section out.
        </p>
      )}
      <ul className="grid gap-5">
        {rows.map((row, index) => {
          const change = (part: Partial<Row>) => {
            draft.change((current) => replaceAt(current, index, part));
          };
          const error = (field: string) => draft.errors[`items.${String(index)}.${field}`];
          return (
            <li
              key={row.key}
              className="ring-chip-edge grid gap-4 rounded-[24px] p-4 ring-1 ring-inset"
            >
              <Field
                label="Name"
                value={row.name}
                maxLength={80}
                error={error("title")}
                onChange={(name) => {
                  change({ name });
                }}
              />
              <Field
                label="What it studies"
                rows={2}
                value={row.topic}
                maxLength={118}
                onChange={(topic) => {
                  // The title is one line on the site.
                  change({ topic: topic.replace(/\n/g, " ") });
                }}
              />
              <Field
                label="Status"
                options={STATUSES}
                value={row.status}
                maxLength={40}
                error={error("status")}
                onChange={(status) => {
                  change({ status });
                }}
              />
            </li>
          );
        })}
      </ul>
    </SectionEditor>
  );
}
