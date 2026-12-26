import { Loading } from "@/components/handwriting";

/** The menu stays while a section loads beside it. */
export default function DeskLoading() {
  return <Loading tone="cream" className="h-[calc(100svh-4rem)] lg:h-svh" />;
}
