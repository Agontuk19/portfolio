import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readRelease } from "@/lib/env";
import "./globals.css";

const release = readRelease();

export const metadata: Metadata = {
  title: "Portfolio",
  description: "A personal portfolio, under construction.",
  // Remove when real content is published.
  robots: { index: false, follow: false },
  // Lets the release workflow check which version is live. The repository is public anyway.
  ...(release && { other: { release } }),
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
