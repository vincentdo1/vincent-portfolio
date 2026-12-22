import { FileText, Mail } from "lucide-react";
import { button } from "@/components/button";
import { ContactTrigger } from "@/components/contact/contact-trigger";
import { SectionHeading } from "@/components/sections/section-heading";
import { contact, site } from "@/lib/content";

/** The closing band. The knight from the section above is still in view here. */
export function ContactSection() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative scroll-mt-14 border-t border-border px-safe py-14 sm:py-16"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <SectionHeading id="contact-heading">Your move</SectionHeading>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
            {contact.availability} Based in {site.location}.
            {/* ", open to relocation" is parked, see NOTES.md */}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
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
