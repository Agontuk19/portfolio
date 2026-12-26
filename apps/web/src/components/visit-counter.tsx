"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Reports each page a visitor opens, for the totals in the dashboard. It sets no cookie and
 * stores nothing in the browser.
 */
export function VisitCounter() {
  const path = usePathname();
  const reported = useRef<string | null>(null);

  useEffect(() => {
    if (reported.current === path) return;
    const [arrival] = performance.getEntriesByType("navigation");
    const isNew =
      reported.current === null &&
      !(arrival instanceof PerformanceNavigationTiming && arrival.type === "reload");
    reported.current = path;
    // Moving between pages, or reloading one, is not a new arrival.
    const referrer = isNew ? document.referrer : window.location.origin;
    navigator.sendBeacon("/api/page-views", JSON.stringify({ path, referrer }));
  }, [path]);

  return null;
}
