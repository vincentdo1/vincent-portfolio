import { FileText, Github, Linkedin, Mail } from "lucide-react";
import { ContactTrigger } from "@/components/contact/contact-trigger";
import { NavSpy } from "@/components/nav-spy";
import { site } from "@/lib/content";

/**
 * The fixed header. Labels hidden with `display: none` are hidden from screen
 * readers too, so every icon-only control carries an aria-label.
 */

const SECTION_LINKS = [
  // Work stays visible at every width, so phones keep one section link
  { label: "Work", id: "work", alwaysVisible: true },
  { label: "Experience", id: "experience", alwaysVisible: false },
  { label: "About", id: "profile", alwaysVisible: false },
];

const EXTERNAL_LINKS = [
  { label: "Résumé", href: site.resume, icon: FileText, alwaysVisible: true },
  { label: "GitHub", href: site.github, icon: Github, alwaysVisible: false },
  {
    label: "LinkedIn",
    href: site.linkedin,
    icon: Linkedin,
    alwaysVisible: false,
  },
];

export function TopBar() {
  return (
    // px-safe sits outside the max-width box, as it does in every section, so
    // the header's edges line up with the content below it
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-background/80 px-safe backdrop-blur-md print:hidden">
      <NavSpy ids={SECTION_LINKS.map((l) => l.id)} />
      <div className="mx-auto flex h-14 max-w-page items-center justify-between gap-2">
        <a
          href="#top"
          aria-label={`${site.name}, back to top`}
          className="inline-flex h-11 shrink-0 items-center font-display text-xl uppercase transition-colors hover:text-primary"
        >
          {site.name}
        </a>

        <nav
          aria-label="Primary"
          className="flex min-w-0 items-center gap-0.5 sm:gap-1"
        >
          {SECTION_LINKS.map(({ label, id, alwaysVisible }) => (
            <a
              key={id}
              href={`#${id}`}
              className={`nav-link h-11 items-center px-2 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground sm:px-3 ${
                alwaysVisible ? "inline-flex" : "hidden md:inline-flex"
              }`}
            >
              {label}
            </a>
          ))}

          {EXTERNAL_LINKS.map(({ label, href, icon: Icon, alwaysVisible }) => (
            <a
              key={label}
              href={href}
              aria-label={`${label} (opens in new tab)`}
              target="_blank"
              rel="noopener noreferrer"
              // one display class only: `hidden` and `inline-flex` are the same
              // Tailwind property group, so listing both leaves the winner up
              // to stylesheet order rather than class order
              className={`h-11 items-center gap-2 px-2.5 text-muted-foreground transition-colors hover:text-primary sm:px-3 ${
                alwaysVisible ? "inline-flex" : "hidden sm:inline-flex"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {/* lg, not md: at md these labels overflow an 844px landscape
                  phone and push Message off the edge */}
              <span
                className="hidden font-mono text-xs uppercase tracking-[0.2em] lg:inline"
                aria-hidden="true"
              >
                {label}
              </span>
            </a>
          ))}

          {/* "Message", not "Email": this opens an in-page form. */}
          <ContactTrigger
            aria-label="Message Vincent"
            className="tactical-chip ml-1 inline-flex h-11 shrink-0 items-center gap-2 bg-primary px-3 text-primary-foreground transition-colors hover:bg-foreground sm:px-4"
          >
            <Mail className="hidden h-3.5 w-3.5 xs:block" aria-hidden="true" />
            <span className="font-mono text-xs uppercase tracking-[0.2em]">
              Message
            </span>
          </ContactTrigger>
        </nav>
      </div>
    </header>
  );
}
