"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { confirmLeaving } from "@/components/desk/unsaved";
import { OverviewIcon } from "@/components/icons";

export function DeskLink({ href, children }: Readonly<{ href: string; children: string }>) {
  const isCurrent = usePathname() === href;
  return (
    <Link
      href={href}
      prefetch={false}
      onNavigate={confirmLeaving}
      data-pull
      aria-current={isCurrent ? "page" : undefined}
      className="flex min-h-11 items-center px-0.5 text-sm whitespace-nowrap min-[400px]:px-1 min-[400px]:text-[0.9375rem] transition-[color,translate] duration-300 hover:text-white aria-[current=page]:font-bold aria-[current=page]:text-white sm:text-lg lg:px-0 lg:hover:translate-x-1.5"
    >
      {href === "/admin" ? (
        <>
          {/* Six words do not fit beside each other on a phone, so this one is a picture. */}
          <OverviewIcon className="size-6 sm:hidden" />
          <span className="max-sm:sr-only">{children}</span>
        </>
      ) : (
        children
      )}
    </Link>
  );
}
