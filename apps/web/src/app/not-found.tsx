import Link from "next/link";
import { connection } from "next/server";

/**
 * Only for addresses outside the public site. Public pages use their own, with the header.
 * Rendered per request like every page, so that it gets a nonce and the build needs no API.
 */
export default async function RootNotFound() {
  await connection();
  return (
    <main className="bg-navy min-h-screen px-[22px] pt-24 text-white lg:px-[50px]">
      <h1 className="text-5xl font-extrabold">This page doesn’t exist</h1>
      <Link href="/" className="mt-8 inline-block text-lg underline underline-offset-8">
        Go to the home page
      </Link>
    </main>
  );
}
