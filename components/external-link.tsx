import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

/**
 * A link to another site, always in a new tab. `about` finishes the link's
 * name for screen readers, so two "Live demo" links can be told apart.
 */
export function ExternalLink({
  href,
  about,
  className = "inline-flex min-h-11 items-center gap-1 text-primary underline-offset-4 hover:underline",
  children,
}: {
  href: string;
  about?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only">
        {about ? `for ${about} ` : ""}(opens in new tab)
      </span>
    </a>
  );
}
