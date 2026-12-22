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
      className="scroll-mt-20 border-t border-border py-10 lg:grid lg:grid-cols-12 lg:gap-x-10"
    >
      <FieldRegion targetId={id} shape={shape} />

      <p className="font-mono text-xs uppercase leading-relaxed tracking-[0.14em] text-muted-foreground lg:col-span-2 lg:pt-2">
        <span className={role.current ? "text-signal" : "text-foreground"}>
          {role.period}
        </span>
        <span className="lg:hidden"> · </span>
        <span className="lg:block">{role.location}</span>
      </p>

      <div className="mt-4 lg:col-span-6 lg:mt-0" data-reveal>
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
          <p className="mt-1 text-sm">
            <ExternalLink href={role.link.href} about={role.company}>
              {role.link.label}
            </ExternalLink>
          </p>
        )}
        <Readout items={role.readout} className="mt-6 max-w-md" />
      </div>

      <FieldSlot
        shape={shape}
        className="mt-8 h-64 lg:col-span-4 lg:mt-0 lg:h-auto lg:min-h-64"
      />
    </article>
  );
}

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="relative scroll-mt-14 px-safe py-16 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl">
        <SectionHeading id="experience-heading">Experience</SectionHeading>

        <div data-field-scope="" className="relative mt-10">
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
