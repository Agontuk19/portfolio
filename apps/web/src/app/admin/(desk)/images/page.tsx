import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readLibrary } from "@/features/media/manage/data";
import { Library } from "@/features/media/manage/library";
import { requireSession } from "@/lib/auth/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Images" };

export default async function ImagesPage({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  const { token } = await requireSession();
  const asked = Number((await searchParams).page ?? 1);
  const page = Number.isInteger(asked) && asked > 0 && asked < 10_000 ? asked : 1;
  const library = await readLibrary(token, page);
  // The last file of a page was deleted, for example.
  if (library.items.length === 0 && page > 1) redirect("/admin/images");
  return <Library {...library} />;
}
