import { ExternalLink } from "@/components/external-link";
import { FieldRegion } from "@/components/field/field-region";
import { FieldSlot, FieldStage } from "@/components/field/field-slot";
import { SectionHeading } from "@/components/sections/section-heading";
import {
  capabilities,
  education,
  profile,
  site,
  techStack,
} from "@/lib/content";

const label =
  "font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground";

/** How I work: how, with what, and what else. */
export function ProfileSection() {
  return (
    <section
      id="profile"
      aria-labelledby="profile-heading"
      className="relative scroll-mt-14 px-safe py-16 sm:py-20"
    >
      <FieldRegion targetId="profile" shape="knight" />

      <div className="mx-auto w-full max-w-7xl">
        <div data-field-scope="" className="relative">
          <div className="lg:w-2/3">
            <SectionHeading id="profile-heading">How I work</SectionHeading>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-foreground/90 sm:text-xl sm:leading-relaxed">
              {profile.lead}
            </p>

            <FieldSlot shape="knight" className="mt-8 h-72 lg:hidden" />

            <ul className="mt-8 lg:mt-10">
              {capabilities.map((c) => (
                <li
                  key={c.code}
                  className="grid gap-x-8 gap-y-3 border-t border-border py-7 sm:grid-cols-[13rem_minmax(0,1fr)]"
                  data-reveal
                >
                  <h3 className="font-display text-3xl uppercase leading-[0.95]">
                    {c.title}
                  </h3>
                  <div>
                    <p className="leading-relaxed text-foreground/90">
                      {c.body}
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      {c.tools.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <FieldStage className="w-1/3" />
        </div>

        <div className="grid gap-x-10 gap-y-10 border-t border-border pt-10 lg:grid-cols-12">
          <div className="lg:col-span-8" data-reveal>
            <h3 className={label}>Core stack</h3>
            <dl className="mt-5 grid gap-x-8 gap-y-6 xs:grid-cols-2 sm:grid-cols-4">
              {techStack.map((group) => (
                <div key={group.label}>
                  <dt className="text-sm text-primary">{group.label}</dt>
                  {group.items.map((item) => (
                    <dd key={item} className="mt-1.5 text-sm">
                      {item}
                    </dd>
                  ))}
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-4" data-reveal>
            <h3 className={label}>Education</h3>
            <p className="mt-5 font-display text-3xl uppercase leading-none">
              {education.short}
            </p>
            <p className="mt-2 text-sm">{education.degree}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {education.years}
            </p>
          </div>

          <p
            className="max-w-prose text-sm leading-relaxed text-muted-foreground lg:col-span-8"
            data-reveal
          >
            {profile.alsoBuilt}{" "}
            <ExternalLink
              href={profile.alsoBuiltHref}
              about="Exploding Chickens"
            >
              Live demo
            </ExternalLink>
          </p>

          <p
            className="text-sm leading-relaxed text-muted-foreground lg:col-span-4"
            data-reveal
          >
            {profile.offClock}{" "}
            <ExternalLink href={site.chesscom}>
              chess.com/{site.chesscomHandle}
            </ExternalLink>
          </p>
        </div>
      </div>
    </section>
  );
}
