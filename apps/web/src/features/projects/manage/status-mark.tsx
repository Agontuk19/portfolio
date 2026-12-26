import { cn } from "@/lib/utils";

/** Whether visitors can see a project. The words carry it, and the dot only repeats them. */
export function StatusMark({ status }: Readonly<{ status: "draft" | "published" }>) {
  const isLive = status === "published";
  return (
    <span className="mt-0.5 inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={cn("size-2 rounded-full", isLive ? "bg-leaf-dot" : "ring-steel ring-[1.5px]")}
        aria-hidden="true"
      />
      {isLive ? "Live" : "Draft"}
    </span>
  );
}
