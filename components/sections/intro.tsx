import { ArrowDown, FileText, Mail } from "lucide-react";
import { button } from "@/components/button";
import { ContactTrigger } from "@/components/contact/contact-trigger";
import { FieldRegion } from "@/components/field/field-region";
import { FieldSlot } from "@/components/field/field-slot";
import { Readout } from "@/components/sections/readout";
import { intro, site } from "@/lib/content";

/**
 * The opening screen, with the page's only `<h1>`. The particles gather above
 * the copy on phones and to the right of it on wide screens.
 *
 * No `overflow-hidden` here: it clips the buttons on short screens.
 */
export function Intro() {
  return (
    <section
      id="intro"
      aria-labelledby="intro-heading"
      // pt-14 clears the fixed header
      className="relative flex min-h-svh flex-col px-safe pt-14 pb-10 lg:justify-center lg:pb-14"
    >
      <FieldRegion targetId="intro" shape="scatter" />
      <FieldSlot
        shape="scatter"
        // wider than a phone and tucked behind the name, so it reads as sky
        // and not as a picture above the text
        className="-mx-[25%] -mb-20 min-h-52 flex-1 lg:absolute lg:inset-y-0 lg:right-0 lg:m-0 lg:w-[60%]"
      />
      {/* keeps the copy readable over the stars, without hiding them */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 hidden w-[62%] bg-linear-to-r from-background via-background/70 to-transparent lg:block"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-primary sm:text-xs sm:tracking-[0.3em]">
          {site.role} · {site.focusAreas}
        </p>

        <h1
          id="intro-heading"
          // fills a phone's width; capped by height on a laptop
          className="-ml-[0.03em] mt-4 whitespace-nowrap font-display text-[21.5vw] uppercase leading-[0.82] sm:text-[min(17vw,28svh)] lg:mt-6 lg:text-[min(16vw,27svh)]"
        >
          {intro.title}
        </h1>

        <p className="mt-5 max-w-2xl leading-relaxed text-foreground/90 sm:text-lg lg:mt-7 lg:text-xl lg:leading-relaxed">
          {intro.body}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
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
      </div>
    </section>
  );
}
