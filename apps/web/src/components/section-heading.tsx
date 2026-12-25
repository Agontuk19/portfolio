import { cn } from "@/lib/utils";

type SectionHeadingProps = Readonly<{
  title: string;
  id: string;
  intro?: string;
  tone?: "light" | "dark";
  /** 1 when the section is the whole page. */
  level?: 1 | 2;
  className?: string;
}>;

/** The heading that opens each section, with a short line about it. */
export function SectionHeading({
  title,
  id,
  intro,
  tone = "light",
  level = 2,
  className,
}: SectionHeadingProps) {
  const dark = tone === "dark";
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className={cn("max-w-xl", className)}>
      <Heading
        id={id}
        className={cn(
          "text-5xl leading-[1.02] font-bold tracking-[-0.025em] lg:text-[3.875rem]",
          dark ? "text-white" : "text-ink",
        )}
      >
        {title}
      </Heading>
      {intro && (
        <p
          className={cn(
            "mt-3.5 text-lg leading-[1.38] text-pretty lg:text-[1.3125rem]",
            dark ? "text-mist" : "text-slate",
          )}
        >
          {intro}
        </p>
      )}
      {!dark && <div className="bg-accent-bar mt-6 h-[3px] w-16" aria-hidden="true" />}
    </div>
  );
}
