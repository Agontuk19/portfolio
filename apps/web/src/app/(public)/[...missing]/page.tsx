import { notFound } from "next/navigation";

/** Sends unknown addresses to the not-found page inside the site's header and footer. */
export default function MissingPage(): never {
  notFound();
}
