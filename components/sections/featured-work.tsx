import type { ReactNode } from "react";
import { button } from "@/components/button";
import { ExternalLink } from "@/components/external-link";
import { FieldRegion } from "@/components/field/field-region";
import { Readout } from "@/components/sections/readout";
import { SectionHeading } from "@/components/sections/section-heading";
import { ChessPuzzle } from "@/components/work/chess-puzzle";
import { RouteFinder, type Answer } from "@/components/work/route-finder";
import {
  airportIndex,
  airports as graph,
  findRoute,
} from "@/lib/airports/graph";
import { finder, profile, projects, type Project } from "@/lib/content";

function ProjectCopy({
  project,
  className,
  children,
}: {
  project: Project;
  className: string;
  children?: ReactNode;
}) {
  return (
    <div className={className} data-reveal>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
        {project.kicker}
      </p>
      <h3
        id={`${project.id}-heading`}
        className="mt-3 font-display text-5xl uppercase leading-[0.9] sm:text-6xl"
      >
        {project.name}
      </h3>
      <p className="mt-5 max-w-xl leading-relaxed text-foreground/90 sm:text-lg sm:leading-relaxed">
        {project.body}
      </p>
      <Readout items={project.readout} className="mt-7 max-w-xl" />
      <div className="mt-7 flex flex-wrap gap-2">
        {project.links.map((l, i) => (
          <ExternalLink
            key={l.label}
            href={l.href}
            about={project.name}
            className={i === 0 ? button.primary : button.outline}
          >
            {l.label}
          </ExternalLink>
        ))}
      </div>
      {children}
    </div>
  );
}

const [chess, airports] = projects;

/** The route finder's opening answer, worked out when the page is built. */
function firstAnswer(): Answer {
  const { from, to, mode } = finder.start;
  const { path, km, reached } = findRoute(
    airportIndex(from),
    airportIndex(to),
    mode,
  );
  return {
    stops: path.map((i) => ({ code: graph[i].code, city: graph[i].city })),
    km,
    reached: reached.length,
    total: graph.length,
    ms: null,
  };
}

export function FeaturedWork() {
  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="relative scroll-mt-14 px-safe pt-12 pb-8"
    >
      <div className="mx-auto w-full max-w-page">
        <SectionHeading id="work-heading">Featured work</SectionHeading>

        <article
          id={chess.id}
          aria-labelledby={`${chess.id}-heading`}
          // scroll-mt clears the fixed header when linked to directly
          className="mt-8 grid scroll-mt-20 items-center gap-10 lg:grid-cols-12"
        >
          <FieldRegion targetId={chess.id} shape="brain" />
          <ProjectCopy project={chess} className="lg:col-span-5" />
          <div className="lg:col-span-7 print:hidden">
            <ChessPuzzle />
          </div>
        </article>

        <article
          id={airports.id}
          aria-labelledby={`${airports.id}-heading`}
          className="mt-10 grid scroll-mt-20 items-center gap-10 lg:grid-cols-12"
        >
          <FieldRegion targetId={airports.id} shape="globe" />
          <ProjectCopy
            project={airports}
            className="lg:col-span-5 lg:col-start-8"
          />
          <div className="lg:col-span-7 lg:row-start-1 print:hidden">
            <RouteFinder initial={firstAnswer()} />
          </div>
        </article>

        <p
          className="mt-6 border-t border-border pt-3 leading-relaxed text-muted-foreground"
          data-reveal
        >
          {profile.alsoBuilt}{" "}
          <ExternalLink href={profile.alsoBuiltHref} about="Exploding Chickens">
            Live demo
          </ExternalLink>
        </p>
      </div>
    </section>
  );
}
