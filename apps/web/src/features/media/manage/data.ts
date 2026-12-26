import "server-only";

import { apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";

export type MediaFile = Schemas["MediaAssetInfo"];

const PAGE_SIZE = 24;

export type LibraryPage = Readonly<{
  items: readonly MediaFile[];
  total: number;
  page: number;
  pages: number;
}>;

/** One page of every stored file, newest first. Never cached. */
export async function readLibrary(token: string, page: number): Promise<LibraryPage> {
  const { items, total } = await apiCall("get", "/api/v1/admin/media", {
    token,
    query: { page, page_size: PAGE_SIZE },
  });
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
