"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function NavigationProgress() {
  const { pending } = useLinkStatus();
  if (!pending) return null;

  return (
    <span className="navigation-progress" role="status" aria-live="polite">
      <span className="navigation-progress-bar" aria-hidden="true" />
      <span className="navigation-progress-label">
        <span className="navigation-spinner" aria-hidden="true" />
        Loading…
      </span>
    </span>
  );
}

export default function NavigationLink({
  children,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <NavigationProgress />
    </Link>
  );
}
