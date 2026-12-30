import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { readSiteUrl } from "@/lib/env";

/**
 * Pages that must stay out of search results say so themselves. Closing them here instead would
 * stop search engines from reading that.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const site = readSiteUrl();
  if (!site) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${site}/sitemap.xml`,
  };
}
