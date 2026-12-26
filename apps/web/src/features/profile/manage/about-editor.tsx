"use client";

import { useTransition } from "react";
import { Field } from "@/components/desk/field";
import { SectionEditor } from "@/components/desk/section-editor";
import { useDraft } from "@/components/desk/use-draft";
import { NOT_SENT, type SaveFailure } from "@/lib/api/save-result";
import { replaceAt } from "@/lib/list";
import { AboutContent } from "../about-section";
import { aboutMarkdown, aboutParts, type AboutParts } from "../about-text";
import { saveAbout } from "./actions";

type Row = Readonly<{ key: string; title: string; text: string }>;
type Form = Readonly<{ lead: string; rows: readonly Row[]; belief: string }>;

function formFrom(markdown: string): Form {
  const { lead, facets, belief } = aboutParts(markdown);
  return {
    lead,
    rows: facets.map(({ title, text }, index) => ({
      key: String(index),
      title: title ?? "",
      text,
    })),
    belief: belief ?? "",
  };
}

function partsOf({ lead, rows, belief }: Form): AboutParts {
  return {
    lead,
    facets: rows.map(({ title, text }) => ({ title: title.trim() || null, text })),
    belief,
  };
}

/** Each part has its place and its drawing on the site, so none can be left out. */
function emptyFields({ lead, rows, belief }: Form): SaveFailure | null {
  const texts = {
    lead,
    ...Object.fromEntries(
      rows.flatMap(({ key, title, text }) => [
        [`${key}.title`, title],
        [`${key}.text`, text],
      ]),
    ),
    belief,
  };
  const fields = Object.fromEntries(
    Object.entries(texts)
      .filter(([, text]) => !text.trim())
      .map(([field]) => [field, "Write something here."]),
  );
  if (Object.keys(fields).length === 0) return null;
  return { ok: false, message: "Every part needs some text.", fields };
}

/** Changes the words of the about section. Its parts are fixed, because each has a drawing. */
export function AboutEditor({ markdown, name }: Readonly<{ markdown: string; name: string }>) {
  const draft = useDraft(formFrom(markdown));
  const [isPending, startTransition] = useTransition();
  const form = draft.value;

  const setRows = (next: (rows: readonly Row[]) => readonly Row[]) => {
    draft.change((current) => ({ ...current, rows: next(current.rows) }));
  };

  return (
    <SectionEditor
      title="About"
      isChanged={draft.isChanged}
      isPending={isPending}
      notice={draft.notice}
      failure={draft.failure}
      onSave={() => {
        const empty = emptyFields(form);
        if (empty) {
          draft.fail(empty);
          return;
        }
        startTransition(async () => {
          const result = await saveAbout(aboutMarkdown(partsOf(form))).catch(() => NOT_SENT);
          if (result.ok) draft.succeed(form, "Saved. The live page is updated.");
          else draft.fail(result);
        });
      }}
      previewClassName="bg-cream"
      preview={<AboutContent parts={aboutParts(aboutMarkdown(partsOf(form)))} name={name} />}
    >
      <div className="grid gap-7">
        <Field
          label="Opening"
          hint="The large first paragraph."
          rows={4}
          value={form.lead}
          error={draft.errors.lead ?? draft.errors.about_markdown}
          onChange={(lead) => {
            draft.change((current) => ({ ...current, lead }));
          }}
        />
        <section aria-labelledby="parts-title">
          <h2 id="parts-title" className="text-xl font-bold tracking-[-0.01em]">
            Paragraphs with a drawing
          </h2>
          <ul className="mt-3 grid gap-4">
            {form.rows.map((row, index) => (
              <li key={row.key} className="ring-chip-edge rounded-[24px] p-4 ring-1 ring-inset">
                <Field
                  label="Heading"
                  value={row.title}
                  error={draft.errors[`${row.key}.title`]}
                  onChange={(title) => {
                    setRows((rows) => replaceAt(rows, index, { title }));
                  }}
                />
                <div className="mt-3">
                  <Field
                    label="Text"
                    rows={3}
                    value={row.text}
                    error={draft.errors[`${row.key}.text`]}
                    onChange={(text) => {
                      setRows((rows) => replaceAt(rows, index, { text }));
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <Field
          label="Quote"
          hint="The statement on the navy card."
          rows={3}
          value={form.belief}
          error={draft.errors.belief}
          onChange={(belief) => {
            draft.change((current) => ({ ...current, belief }));
          }}
        />
      </div>
    </SectionEditor>
  );
}
