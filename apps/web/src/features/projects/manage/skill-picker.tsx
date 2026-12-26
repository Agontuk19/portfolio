import type { Schemas } from "@/lib/api/load";

type SkillChoice = Schemas["SkillChoice"];

function byCategory(skills: readonly SkillChoice[]): [string, SkillChoice[]][] {
  const groups = new Map<string, SkillChoice[]>();
  for (const skill of skills) {
    const name = skill.category ?? "Other";
    groups.set(name, [...(groups.get(name) ?? []), skill]);
  }
  return [...groups];
}

/** The skills a project used. They appear on its page in the order they were chosen. */
export function SkillPicker({
  skills,
  chosen,
  onChange,
}: Readonly<{
  skills: readonly SkillChoice[];
  chosen: readonly string[];
  onChange: (ids: readonly string[]) => void;
}>) {
  return (
    <fieldset data-pull>
      <legend className="text-mist font-medium">Skills used</legend>
      <div className="mt-2 grid gap-4">
        {byCategory(skills).map(([category, choices]) => (
          <div key={category}>
            <p className="text-haze">{category}</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {choices.map((skill) => (
                <label
                  key={skill.id}
                  className="border-rule has-checked:bg-sand has-checked:border-sand has-checked:text-ink has-focus-visible:outline-sand hover:border-mist cursor-pointer rounded-full border px-4 py-2 transition-[background-color,border-color,color,scale] duration-300 active:scale-95 has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={chosen.includes(skill.id)}
                    onChange={(event) => {
                      onChange(
                        event.target.checked
                          ? [...chosen, skill.id]
                          : chosen.filter((id) => id !== skill.id),
                      );
                    }}
                  />
                  {skill.name}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
