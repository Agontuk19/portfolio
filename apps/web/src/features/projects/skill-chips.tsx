import Link from "next/link";
import { cn } from "@/lib/utils";

export type SkillChip = Readonly<{ slug: string; name: string }>;

/** Each skill links to the projects that use it. */
export function SkillChips({
  skills,
  tone = "light",
}: Readonly<{ skills: readonly SkillChip[]; tone?: "light" | "dark" }>) {
  if (skills.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2.5" aria-label="Skills">
      {skills.map((skill) => (
        <li key={skill.slug}>
          <Link
            href={`/projects?skill=${encodeURIComponent(skill.slug)}`}
            className={cn(
              "inline-block rounded-[18px] px-3.5 py-[7px] text-base font-medium transition-colors",
              tone === "dark"
                ? "bg-chip text-[#f1f3f7] hover:bg-line"
                : "text-ink shadow-[inset_0_0_0_1px_var(--color-chip-edge)] bg-white hover:bg-sand",
            )}
          >
            {skill.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
