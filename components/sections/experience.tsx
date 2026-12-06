"use client";

import { ArrowUpRight } from "lucide-react";
import { Readout } from "@/components/sections/readout";
import { useFieldSection } from "@/lib/three/use-field-section";
import { experiences, type Experience } from "@/lib/content";
import type { ShapeKey } from "@/lib/three/shapes";

/**
 * Field shape per role, in `experiences` order; must match `SHAPE_ORDER` in
 * `lib/three/shapes.ts`. Per-role registration only works because the roles
 * stack; if this list goes multi-column, register the section instead.
 */
const ROLE_SHAPES: ShapeKey[] = ["chip", "rocket", "handset", "dna"];

function Role({ role, shape }: { role: Experience; shape: ShapeKey }) {
  const ref = useFieldSection<HTMLElement>(shape);
  const id = role.company.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <article
      ref={ref}
      id={id}
      className="scroll-mt-20 border border-border/60 bg-card/80 p-6 sm:p-7"
      aria-labelledby={`${id}-heading`}
      data-reveal
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3
          id={`${id}-heading`}
          className="font-display text-2xl sm:text-3xl uppercase leading-none"
        >
          {role.company}
        </h3>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {role.period} · {role.location}
        </p>
      </div>

      <p className="font-mono text-xs uppercase tracking-wider text-primary mt-1.5">
        {role.role}
        {role.current && (
          <>
            {" "}
            <span className="text-muted-foreground">· Current</span>
          </>
        )}
      </p>

      {/* max-w-prose: full-width lines on desktop are too long to read */}
      <p className="text-[15px] text-foreground/90 leading-relaxed mt-4 max-w-prose">
        {role.body}
      </p>

      {role.note && (
        <p className="text-sm text-muted-foreground leading-relaxed mt-2 max-w-prose">
          {role.note}
        </p>
      )}

      {/* a quiet inline link: it's a citation, not a call to action */}
      {role.link && (
        <p className="mt-2">
          <a
            href={role.link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center min-h-11 py-1 text-sm text-primary hover:underline"
          >
            {role.link.label}
            <ArrowUpRight
              className="inline h-3 w-3 ml-0.5 align-baseline"
              aria-hidden="true"
            />
            <span className="sr-only">
              for {role.company} (opens in new tab)
            </span>
          </a>
        </p>
      )}

      <Readout items={role.readout} className="mt-5 max-w-md" />
    </article>
  );
}

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="relative scroll-mt-20 px-safe py-16 sm:py-20 border-t border-border/60"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-8">
          <h2
            id="experience-heading"
            className="font-display text-4xl sm:text-5xl uppercase leading-none"
          >
            Experience
          </h2>
        </div>

        <ol className="grid gap-5">
          {experiences.map((e, i) => (
            <li key={e.company}>
              <Role role={e} shape={ROLE_SHAPES[i] ?? "rocket"} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
