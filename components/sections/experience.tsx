import { ExternalLink } from "@/components/external-link";
import { FieldRegion } from "@/components/field/field-region";
import { FieldSlot, FieldStage } from "@/components/field/field-slot";
import { Readout } from "@/components/sections/readout";
import { SectionHeading } from "@/components/sections/section-heading";
import { experiences, type Experience } from "@/lib/content";
import type { ShapeKey } from "@/lib/field/order";

/** A shape per role, in `experiences` order; must follow lib/field/order.ts. */
const ROLE_SHAPES: ShapeKey[] = ["chip", "rocket", "handset", "dna"];

function Role({ role, shape }: { role: Experience; shape: ShapeKey }) {
  const id = role.company.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <article
      id={id}
      aria-labelledby={`${id}-heading`}
      className="group grid scroll-mt-20 gap-x-8 border-t border-border py-6 sm:grid-cols-[minmax(0,1fr)_14rem] lg:grid-cols-12 lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-10 print:block"
    >
      <FieldRegion targetId={id} shape={shape} />

      {/* The line over the dates marks the role whose shape is showing, since
          several are on a wide screen at once. */}
      <p className="relative font-mono text-xs uppercase leading-relaxed tracking-[0.14em] text-muted-foreground before:absolute before:inset-x-0 before:-top-6 before:hidden before:h-0.5 before:origin-left before:scale-x-0 before:bg-primary before:transition-transform before:duration-500 group-data-current:before:scale-x-100 lg:col-span-2 lg:pt-1.5 lg:before:block">
        <span className={role.current ? "text-signal" : "text-foreground"}>
          {role.period}
        </span>
        <span className="lg:hidden"> · </span>
        <span className="lg:block">{role.location}</span>
      </p>

      <div
        className="mt-4 lg:col-span-6 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:mt-0"
        data-reveal
      >
        <h3
          id={`${id}-heading`}
          className="font-display text-4xl uppercase leading-[0.9] sm:text-5xl"
        >
          {role.company}
        </h3>
        <p className="mt-2 font-mono text-xs uppercase tracking-[0.14em] text-primary">
          {role.role}
          {role.current && <span className="text-signal"> · Current</span>}
        </p>
        <p className="mt-4 max-w-prose leading-relaxed text-foreground/90">
          {role.body}
        </p>
        {role.note && (
          <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground">
            {role.note}
          </p>
        )}
        {/* a citation, so a quiet inline link and not a button */}
        {role.link && (
          <p className="text-sm">
            <ExternalLink href={role.link.href} about={role.company}>
              {role.link.label}
            </ExternalLink>
          </p>
        )}
      </div>

      {/* under the dates on wide screens, where that column has the room */}
      <Readout
        items={role.readout}
        stacked
        className="mt-6 max-w-md lg:col-span-2 lg:col-start-1 lg:row-start-2 lg:mt-5"
      />

      <FieldSlot
        shape={shape}
        className="mt-6 h-56 sm:col-start-2 sm:row-span-3 sm:row-start-1 sm:mt-0 sm:h-full lg:col-span-4 lg:col-start-9 lg:row-span-2"
      />
    </article>
  );
}

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="relative scroll-mt-14 px-safe pt-12 pb-8"
    >
      <div className="mx-auto w-full max-w-page">
        <SectionHeading id="experience-heading">Experience</SectionHeading>

        <div data-field-scope="" className="relative mt-8">
          <ol>
            {experiences.map((e, i) => (
              <li key={e.company}>
                <Role role={e} shape={ROLE_SHAPES[i] ?? "rocket"} />
              </li>
            ))}
          </ol>
          <FieldStage className="w-1/3" />
        </div>
      </div>
    </section>
  );
}
