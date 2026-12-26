"use client";

import { useState, useTransition, type DragEvent } from "react";
import { SectionEditor } from "@/components/desk/section-editor";
import { useDraft } from "@/components/desk/use-draft";
import type { Schemas } from "@/lib/api/load";
import { NOT_SENT } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { SkillGrid } from "../arsenal-section";
import { saveSkills } from "./actions";
import {
  addSkill,
  boardFrom,
  findByName,
  moveSkill,
  renameGroup,
  toInput,
  UNLISTED,
  type Board,
  type Group,
} from "./board";
import { SkillTools } from "./skill-tools";

/** A name typed here joins the group with Enter. */
function AddSkill({
  board,
  group,
  onAdd,
}: Readonly<{ board: Board; group: Group; onAdd: (name: string) => void }>) {
  const [name, setName] = useState("");
  const isTaken = findByName(board, name) !== undefined;
  const where =
    group.key === UNLISTED ? "that stays off the site" : `to ${group.name || "this group"}`;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || isTaken) return;
        onAdd(name);
        setName("");
      }}
      className="inline-flex"
    >
      {/* Its width never changes: the row would wrap anew and move skills away from the pointer. */}
      <input
        value={name}
        maxLength={80}
        placeholder="Add a skill"
        aria-label={`Add a skill ${where}`}
        aria-invalid={isTaken}
        onChange={(event) => {
          setName(event.target.value);
        }}
        className="border-steel placeholder:text-slate focus:bg-cream aria-invalid:border-destructive h-11 w-40 rounded-full border border-dashed bg-transparent px-4 transition-colors duration-300 outline-none focus:border-solid"
      />
      {name.trim() && (
        <button
          type="submit"
          disabled={isTaken}
          className="ml-2 min-h-11 font-semibold underline underline-offset-4 disabled:no-underline"
        >
          {isTaken ? "Already here" : "Add"}
        </button>
      )}
    </form>
  );
}

/** Arranges the skills: drag them with a mouse, or choose one to change it. */
export function SkillsEditor({ initial }: Readonly<{ initial: Schemas["AdminSkillBoard"] }>) {
  const draft = useDraft<Board>(boardFrom(initial));
  const [isPending, startTransition] = useTransition();
  const [chosen, setChosen] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  // Where the dragged skill would land. Nothing moves before that, or the page would shift
  // under the mouse. No index means the end of the group.
  const [target, setTarget] = useState<Readonly<{ group: string; index?: number }> | null>(null);
  const board = draft.value;

  const endDrag = () => {
    setDragged(null);
    setTarget(null);
  };
  const drop = (event: DragEvent, group: string, index?: number) => {
    if (!dragged) return;
    event.preventDefault();
    // A skill sits inside its group, which would put it at the end.
    event.stopPropagation();
    draft.change((current) => moveSkill(current, dragged, group, index));
    endDrag();
  };

  const shown = board
    .filter(({ key, skills }) => key !== UNLISTED && skills.length > 0)
    .map(({ name, skills }) => ({
      category: name || "Unnamed group",
      skills: skills.map((skill) => ({ slug: skill.key, name: skill.name })),
    }));

  return (
    <SectionEditor
      title="Skills"
      isChanged={draft.isChanged}
      isPending={isPending}
      notice={draft.notice}
      failure={draft.failure}
      onSave={() => {
        startTransition(async () => {
          const result = await saveSkills(toInput(board)).catch(() => NOT_SENT);
          if (!result.ok) {
            draft.fail(result);
            return;
          }
          setChosen(null);
          draft.succeed(board, "Saved. The live page is updated.", boardFrom(result.board));
        });
      }}
      previewClassName="bg-cream"
      preview={<SkillGrid groups={shown} />}
    >
      <p className="text-slate text-lg text-pretty">
        Choose a skill to rename or move it. With a mouse you can also drag it. Every group keeps at
        least one.
      </p>
      <ul className="mt-5 grid gap-4">
        {board.map((group, index) => {
          const isUnlisted = group.key === UNLISTED;
          const hasChosen = group.skills.some(({ key }) => key === chosen);
          return (
            <li
              key={group.key}
              onDragOver={(event) => {
                if (!dragged) return;
                event.preventDefault();
                setTarget({ group: group.key });
              }}
              onDrop={(event) => {
                drop(event, group.key);
              }}
              className={cn(
                "rounded-[24px] p-4 transition-colors duration-300 md:p-5",
                isUnlisted ? "border-steel/60 border border-dashed" : "bg-paper",
                target?.group === group.key && "ring-steel ring-2 ring-inset",
              )}
            >
              <div className="flex items-center gap-2">
                {isUnlisted ? (
                  <h2 className="flex min-h-11 flex-1 flex-wrap items-center gap-x-2 text-xl font-bold tracking-[-0.01em]">
                    {group.name}
                    <span className="text-slate text-base font-normal tracking-normal">
                      Projects can still use these.
                    </span>
                  </h2>
                ) : (
                  <>
                    <textarea
                      rows={1}
                      value={group.name}
                      maxLength={80}
                      aria-label="Group name"
                      placeholder="Name this group"
                      aria-invalid={draft.errors[`groups.${String(index)}.name`] !== undefined}
                      onChange={(event) => {
                        // Long names wrap, but a name is one line.
                        const value = event.target.value.replace(/\n/g, " ");
                        draft.change((current) => renameGroup(current, group.key, value));
                      }}
                      className="hover:border-chip-edge focus:border-steel aria-invalid:border-destructive field-sizing-content min-h-11 min-w-0 flex-1 resize-none py-1.5 border-b-2 border-transparent bg-transparent text-xl font-bold tracking-[-0.01em] transition-colors duration-300 outline-none"
                    />
                  </>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {group.skills.map((skill, position) => (
                  <button
                    key={skill.key}
                    type="button"
                    draggable
                    aria-pressed={chosen === skill.key}
                    onClick={() => {
                      setChosen(chosen === skill.key ? null : skill.key);
                    }}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", skill.name);
                      setDragged(skill.key);
                    }}
                    onDragEnd={endDrag}
                    onDrop={(event) => {
                      drop(event, group.key, position);
                    }}
                    onDragOver={(event) => {
                      if (!dragged) return;
                      event.preventDefault();
                      event.stopPropagation();
                      setTarget({ group: group.key, index: position });
                    }}
                    className={cn(
                      "border-chip-edge hover:border-steel aria-pressed:bg-navy aria-pressed:border-navy min-h-11 cursor-grab rounded-full border bg-white px-4 font-medium transition-[background-color,border-color,color,opacity] duration-300 active:cursor-grabbing aria-pressed:text-white",
                      dragged === skill.key && "border-steel border-dashed opacity-50",
                      dragged !== skill.key &&
                        target?.group === group.key &&
                        target.index === position &&
                        "border-navy bg-fog",
                    )}
                  >
                    {skill.name || "Unnamed skill"}
                  </button>
                ))}
                <AddSkill
                  board={board}
                  group={group}
                  onAdd={(name) => {
                    draft.change((current) =>
                      addSkill(current, group.key, name, crypto.randomUUID()),
                    );
                  }}
                />
              </div>
              {hasChosen && chosen && (
                <SkillTools key={chosen} board={board} skillKey={chosen} onChange={draft.change} />
              )}
            </li>
          );
        })}
      </ul>
    </SectionEditor>
  );
}
