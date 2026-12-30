import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { loadProfile } from "@/features/profile/data";
import { readGoogleVerification, readRelease, readSiteUrl } from "@/lib/env";
import { describeOwner } from "@/lib/search/describe";
import "./globals.css";

// Downloaded at build time and served from this site, so no request goes to Google.
const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-figtree",
});

const release = readRelease();

export async function generateMetadata(): Promise<Metadata> {
  // Pages render per request, so the build never reads from the API.
  await connection();
  const profile = await loadProfile();
  // Without a profile, the title stays generic rather than repeating content in code.
  const owner = profile.ok ? profile.value : null;
  const name = owner?.display_name ?? "Portfolio";
  const site = readSiteUrl();
  const google = readGoogleVerification();
  return {
    ...(site && { metadataBase: new URL(site) }),
    title: { default: name, template: `%s · ${name}` },
    description: owner ? describeOwner(owner) : undefined,
    // The cover comes from `opengraph-image.tsx`. Title and description follow each page.
    openGraph: { type: "website", siteName: name },
    // Only the public pages of the live site lift this, in their own layout.
    robots: { index: false, follow: false },
    ...(google && { verification: { google } }),
    // Lets the release workflow check which version is live. The repository is public anyway.
    ...(release && { other: { release } }),
  };
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      // Tells Next.js to open pages at their top at once. In-page links still glide.
      data-scroll-behavior="smooth"
      className={figtree.variable}
    >
      <body>{children}</body>
    </html>
  );
}
