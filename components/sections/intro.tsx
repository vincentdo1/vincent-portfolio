import { ArrowDown, FileText, Mail } from "lucide-react";
import { button } from "@/components/button";
import { ContactTrigger } from "@/components/contact/contact-trigger";
import { Opening } from "@/components/sections/opening";
import { Readout } from "@/components/sections/readout";
import { intro, site } from "@/lib/content";

/** The page's opening, with its only `<h1>`. */
export function Intro() {
  return (
    <Opening id="intro">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-primary sm:text-xs sm:tracking-[0.3em]">
        {site.role} · {site.focusAreas}
      </p>

      <h1
        id="intro-heading"
        // fills a phone's width; capped by height on a laptop, and at 19rem on
        // a big monitor, where the name is as wide as the max-w-7xl column
        className="-ml-[0.03em] mt-4 whitespace-nowrap font-display text-[21.5vw] uppercase leading-[0.82] sm:text-[min(17vw,28svh)] wide:text-[min(16vw,27svh,19rem)] lg:mt-6"
      >
        {intro.title}
      </h1>

      <p className="mt-5 max-w-2xl leading-relaxed text-foreground/90 sm:text-lg lg:mt-7 lg:text-xl lg:leading-relaxed">
        {intro.body}
      </p>

      <div className="mt-6 flex flex-wrap gap-2 print:hidden">
        <a href="#work" className={button.primary}>
          <ArrowDown
            className="hidden h-3.5 w-3.5 sm:block"
            aria-hidden="true"
          />
          View work
        </a>
        <ContactTrigger className={button.outline}>
          <Mail className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
          Message
        </ContactTrigger>
        <a
          href={site.resume}
          target="_blank"
          rel="noopener noreferrer"
          className={button.outline}
        >
          <FileText
            className="hidden h-3.5 w-3.5 sm:block"
            aria-hidden="true"
          />
          Résumé
          <span className="sr-only">(opens in new tab)</span>
        </a>
      </div>

      <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-10">
        <Readout items={intro.readout} className="shrink-0 gap-x-6" />
        <p className="max-w-md font-mono text-xs leading-relaxed text-muted-foreground sm:text-[0.8125rem]">
          {intro.hook}
        </p>
      </div>
    </Opening>
  );
}
