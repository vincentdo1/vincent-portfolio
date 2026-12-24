import { FileText, Mail } from "lucide-react";
import { button } from "@/components/button";
import { ContactTrigger } from "@/components/contact/contact-trigger";
import { ExternalLink } from "@/components/external-link";
import { SectionHeading } from "@/components/sections/section-heading";
import { contact, profile, site } from "@/lib/content";

/** The closing band. The knight from the section above is still in view here. */
export function ContactSection() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative scroll-mt-14 border-t border-border px-safe py-10"
    >
      <div className="mx-auto flex w-full max-w-page flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-md">
          <SectionHeading id="contact-heading">Your move</SectionHeading>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            {contact.availability} Based in {site.location}.
            {/* ", open to relocation" is parked, see NOTES.md */}
          </p>
        </div>

        {/* on paper there's nothing to click */}
        <p className="hidden text-sm leading-relaxed print:block">
          {[site.home, site.github, site.linkedin].map((url) => (
            <span key={url} className="block">
              {url.replace("https://", "")}
            </span>
          ))}
        </p>

        <div className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          <p>{profile.offClock}</p>
          <ExternalLink href={site.chesscom}>
            chess.com/{site.chesscomHandle}
          </ExternalLink>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 print:hidden">
          <ContactTrigger className={button.primary}>
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Message
          </ContactTrigger>
          <a
            href={site.resume}
            target="_blank"
            rel="noopener noreferrer"
            className={button.outline}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Résumé
            <span className="sr-only">(opens in new tab)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
