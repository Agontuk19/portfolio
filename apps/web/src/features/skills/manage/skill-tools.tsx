import { Field, SelectField } from "@/components/desk/field";
import { QUIET } from "@/components/desk/pills";
import { cn } from "@/lib/utils";
import {
  isLast,
  moveSkill,
  placeOf,
  removeSkill,
  renameSkill,
  UNLISTED,
  type Board,
} from "./board";

const uses = (count: number) =>
  count === 1 ? "1 project uses it" : `${String(count)} projects use it`;

/** Everything that can be done with the chosen skill. It also does what dragging does. */
export function SkillTools({
  board,
  skillKey,
  onChange,
}: Readonly<{
  board: Board;
  skillKey: string;
  onChange: (next: (board: Board) => Board) => void;
}>) {
  const place = placeOf(board, skillKey);
  if (!place) return null;
  const { group, index, skill } = place;
  const step = (by: number) => {
    onChange((current) => moveSkill(current, skillKey, group.key, index + by));
  };
  return (
    <div className="animate-rise bg-cream mt-4 rounded-[20px] p-4 [animation-duration:0.35s]">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Name"
          value={skill.name}
          maxLength={80}
          onChange={(name) => {
            onChange((current) => renameSkill(current, skillKey, name));
          }}
        />
        <SelectField
          label="Group"
          value={group.key}
          choices={(isLast(group) ? [group] : board).map(({ key, name }) => ({
            value: key,
            label: name || "Unnamed group",
          }))}
          onChange={(to) => {
            onChange((current) => moveSkill(current, skillKey, to));
          }}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-6">
        <button
          type="button"
          disabled={index === 0}
          className={QUIET}
          onClick={() => {
            step(-1);
          }}
        >
          Move earlier
        </button>
        <button
          type="button"
          disabled={index === group.skills.length - 1}
          className={QUIET}
          onClick={() => {
            step(1);
          }}
        >
          Move later
        </button>
        {isLast(group) ? (
          <p className="text-slate">
            The only skill in this group, so it stays. Add another one first.
          </p>
        ) : skill.projects === 0 ? (
          <button
            type="button"
            className={cn(QUIET, "text-destructive")}
            onClick={() => {
              onChange((current) => removeSkill(current, skillKey));
            }}
          >
            Remove
          </button>
        ) : (
          <p className="text-slate">
            {uses(skill.projects)}, so it cannot be removed.
            {group.key !== UNLISTED && " Move it to “Not on the site” to hide it."}
          </p>
        )}
      </div>
    </div>
  );
}
