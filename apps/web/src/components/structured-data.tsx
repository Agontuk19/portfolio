import { asScript } from "@/lib/search/structured-data";

/** Facts for search engines. Browsers neither show nor run them. */
export function StructuredData({ data }: Readonly<{ data: Parameters<typeof asScript>[0] }>) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: asScript(data) }} />;
}
