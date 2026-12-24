import type { ReactNode } from "react";
import { FieldRegion } from "@/components/field/field-region";
import { FieldSlot, FieldStage } from "@/components/field/field-slot";
import { SectionHeading } from "@/components/sections/section-heading";
import { capabilities, education, profile, techStack } from "@/lib/content";

/** One row of the section: a title, and whatever explains it. */
function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div
      className="grid gap-x-8 gap-y-3 border-t border-border py-5 sm:grid-cols-[13rem_minmax(0,1fr)]"
      data-reveal
    >
      <h3 className="font-display text-3xl uppercase leading-[0.95]">
        {title}
      </h3>
      <div>{children}</div>
    </div>
  );
}

/** How I work: how, with what, and what else. The knight stands beside it. */
export function ProfileSection() {
  return (
    <section
      id="profile"
      aria-labelledby="profile-heading"
      className="relative scroll-mt-14 px-safe pt-12"
    >
      <FieldRegion targetId="profile" shape="knight" />

      <div
        data-field-scope=""
        className="relative mx-auto w-full max-w-page pb-6"
      >
        {/* the knight stands on the line above the contact band */}
        <FieldStage shape="knight" className="bottom-5 w-1/3" />
        <div className="lg:w-2/3">
          <div className="gap-x-8 sm:grid sm:grid-cols-[minmax(0,1fr)_14rem] lg:block">
            <div>
              <SectionHeading id="profile-heading">How I work</SectionHeading>
              <p className="mt-5 max-w-3xl text-lg leading-relaxed text-foreground/90 sm:text-xl sm:leading-relaxed">
                {profile.lead}
              </p>
            </div>
            <FieldSlot
              shape="knight"
              className="mt-6 h-64 sm:mt-0 sm:h-full lg:hidden"
            />
          </div>

          <div className="mt-7">
            {capabilities.map((c) => (
              <Row key={c.title} title={c.title}>
                <p className="leading-relaxed text-foreground/90">{c.body}</p>
              </Row>
            ))}

            <Row title="Core stack">
              <dl className="grid gap-y-1.5 leading-relaxed">
                {techStack.map((group) => (
                  <div
                    key={group.label}
                    className="gap-x-4 sm:grid sm:grid-cols-[8.5rem_minmax(0,1fr)]"
                  >
                    <dt className="text-muted-foreground">{group.label}</dt>
                    <dd>{group.items.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </Row>

            <Row title="Education">
              <p className="leading-relaxed">
                {education.school}
                <br />
                {education.degree}{" "}
                <span className="whitespace-nowrap text-muted-foreground">
                  {education.years}
                </span>
              </p>
            </Row>
          </div>
        </div>
      </div>
    </section>
  );
}
