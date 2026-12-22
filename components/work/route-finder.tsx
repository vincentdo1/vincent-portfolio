"use client";

import { ArrowLeftRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import dynamic from "next/dynamic";
import { FieldSlot } from "@/components/field/field-slot";
import type * as Globe from "@/lib/airports/globe";
import type * as Graph from "@/lib/airports/graph";
import { finder } from "@/lib/content";
import {
  onGlobeFrame,
  showRoute,
  turnGlobe,
  type Spot,
} from "@/lib/field/globe-view";
import { useFieldStatus } from "@/lib/field/status";

const FlatGlobe = dynamic(
  () => import("@/components/work/flat-globe").then((m) => m.FlatGlobe),
  { ssr: false },
);

type Library = typeof Graph & typeof Globe;

/** The graph is 30 KB, so it loads when the section comes near. */
let library: Promise<Library> | null = null;
const loadLibrary = () =>
  (library ??= Promise.all([
    import("@/lib/airports/graph"),
    import("@/lib/airports/globe"),
  ]).then(([graph, globe]) => ({ ...graph, ...globe })));

export type Answer = {
  stops: { code: string; city: string }[];
  km: number;
  reached: number;
  total: number;
  /** Null for the answer the server rendered: nobody's browser timed it. */
  ms: number | null;
};

type Query = { from: string; to: string; mode: Graph.Mode };

/** Radius of the particle globe against half the slot's smaller side. */
const GLOBE_FILL = 0.9;
/** Width of the flat globe's viewBox, in globe radii. */
const FLAT_SPAN = 2.24;

export function RouteFinder({ initial }: { initial: Answer }) {
  const [query, setQuery] = useState<Query>(finder.start);
  const [answer, setAnswer] = useState(initial);
  const [route, setRoute] = useState<Graph.Route | null>(null);
  const [view, setView] = useState({ pitch: 0, yaw: 0 });
  const [lib, setLib] = useState<Library | null>(null);
  const flat = useFieldStatus() === "off";

  const area = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const hover = useRef<HTMLDivElement>(null);
  const spotOf = useRef<((airport: number) => Spot) | null>(null);
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const id = useId();

  const search = useCallback((lib: Library, { from, to, mode }: Query) => {
    const start = lib.airportIndex(from);
    const end = lib.airportIndex(to);
    const began = performance.now();
    const found = lib.findRoute(start, end, mode);
    const ms = performance.now() - began;
    const facing = lib.facing(found.path.length ? found.path : [start, end]);
    setRoute(found);
    setView(facing);
    showRoute(found, facing);
    setAnswer({
      stops: found.path.map((i) => lib.airports[i]),
      km: found.km,
      reached: found.reached.length,
      total: lib.airports.length,
      ms,
    });
  }, []);

  /** The question as it stands, for the library to answer once it's loaded. */
  const latest = useRef<Query>(finder.start);
  function ask(change: Partial<Query>) {
    latest.current = { ...latest.current, ...change };
    setQuery(latest.current);
    if (lib) search(lib, latest.current);
  }

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadLibrary().then(
          (loaded) => {
            setLib(loaded);
            search(loaded, latest.current);
          },
          () => {}, // offline: the server's answer stays up
        );
      },
      { rootMargin: "600px" },
    );
    if (area.current) observer.observe(area.current);
    return () => observer.disconnect();
  }, [search]);

  // Labels follow the globe outside React, once per drawn frame.
  const place = useCallback(
    (spot: ((airport: number) => Spot) | null) => {
      spotOf.current = spot;
      const path = route?.path ?? [];
      [...(labels.current?.children ?? [])].forEach((label, i) => {
        const at = spot && path[i] !== undefined ? spot(path[i]) : null;
        const { style, offsetWidth, offsetHeight } = label as HTMLElement;
        style.opacity = at?.front ? "1" : "0";
        if (!at) return;
        // the first label goes on the side away from the route, and the rest
        // take turns above and below it, so neighbours don't collide
        const next = i === 0 && path[1] !== undefined ? spot!(path[1]) : null;
        const x = next && next.x > at.x ? at.x - offsetWidth - 8 : at.x + 8;
        const y = i % 2 ? at.y + 4 : at.y - offsetHeight - 4;
        style.translate = `${x}px ${y}px`;
      });
    },
    [route],
  );

  useEffect(() => {
    if (!flat) return onGlobeFrame(place);
    if (!lib || !area.current) return;
    const { clientWidth, clientHeight } = area.current;
    const radius = Math.min(clientWidth, clientHeight) / FLAT_SPAN;
    place((airport) => {
      const [x, y, z] = lib.turn(
        lib.airportPoints[airport],
        view.pitch,
        view.yaw,
      );
      return { x: x * radius, y: -y * radius, front: z > 0 };
    });
  }, [flat, lib, place, view]);

  /** The airport nearest the pointer, if one is close. */
  function nearest(event: PointerEvent): number | null {
    const spot = spotOf.current;
    if (!spot || !lib || !area.current) return null;
    const box = area.current.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    let best: number | null = null;
    let reach = event.pointerType === "mouse" ? 14 : 24;
    lib.airports.forEach((_, i) => {
      const at = spot(i);
      const away = Math.hypot(at.x - x, at.y - y);
      if (at.front && away < reach) {
        reach = away;
        best = i;
      }
    });
    return best;
  }

  function onPointerMove(event: PointerEvent) {
    const held = drag.current;
    if (held && area.current) {
      const dx = event.clientX - held.x;
      const dy = event.clientY - held.y;
      held.x = event.clientX;
      held.y = event.clientY;
      held.moved += Math.hypot(dx, dy);
      const { width, height } = area.current.getBoundingClientRect();
      const radius = (Math.min(width, height) / 2) * GLOBE_FILL;
      setView((v) => {
        const next = {
          pitch: Math.max(-1.3, Math.min(1.3, v.pitch + dy / radius)),
          yaw: v.yaw + dx / radius,
        };
        turnGlobe(next, true);
        return next;
      });
      return;
    }
    const at = nearest(event);
    const tip = hover.current;
    if (!tip || !lib) return;
    if (at === null || event.pointerType !== "mouse") {
      tip.style.opacity = "0";
      return;
    }
    const spot = spotOf.current!(at);
    tip.textContent = `${lib.airports[at].code} ${lib.airports[at].city}`;
    tip.style.translate = `${spot.x}px ${spot.y}px`;
    tip.style.opacity = "1";
  }

  function onPointerDown(event: PointerEvent) {
    if (!lib || event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, moved: 0 };
    if (hover.current) hover.current.style.opacity = "0";
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerUp(event: PointerEvent) {
    const held = drag.current;
    drag.current = null;
    turnGlobe(view, false);
    if (!held || held.moved > 6 || event.type === "pointercancel") return;
    const at = nearest(event);
    if (at !== null && lib) ask({ to: lib.airports[at].code });
  }

  const flights = answer.stops.length - 1;

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <AirportField
          label={finder.from}
          value={query.from}
          onPick={(from) => ask({ from })}
          lib={lib}
          listId={`${id}-list`}
        />
        <button
          type="button"
          onClick={() => ask({ from: query.to, to: query.from })}
          className="flex h-11 w-11 items-center justify-center border border-border-strong text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">{finder.swap}</span>
        </button>
        <AirportField
          label={finder.to}
          value={query.to}
          onPick={(to) => ask({ to })}
          lib={lib}
          listId={`${id}-list`}
        />
        <datalist id={`${id}-list`}>
          {lib?.airports.map((a) => (
            <option key={a.code} value={a.code}>
              {a.city}, {a.country}
            </option>
          ))}
        </datalist>

        <fieldset className="col-span-3 flex sm:ml-auto">
          <legend className="sr-only">{finder.modeLabel}</legend>
          {(["hops", "distance"] as const).map((m) => (
            <label
              key={m}
              className="flex h-11 flex-1 cursor-pointer items-center justify-center whitespace-nowrap border border-border-strong px-3 text-sm text-muted-foreground transition-colors first-of-type:border-r-0 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name={`${id}-mode`}
                value={m}
                checked={query.mode === m}
                onChange={() => ask({ mode: m })}
                className="sr-only"
              />
              {finder.modes[m]}
            </label>
          ))}
        </fieldset>
      </div>

      <div
        ref={area}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          if (hover.current) hover.current.style.opacity = "0";
        }}
        // pan-y: a sideways swipe turns the globe, an upward one scrolls on
        className="relative mt-4 h-88 cursor-grab touch-pan-y select-none active:cursor-grabbing sm:h-120 lg:h-128"
      >
        {flat && lib ? (
          <FlatGlobe
            route={route}
            pitch={view.pitch}
            yaw={view.yaw}
            className="h-full w-full"
          />
        ) : (
          <FieldSlot shape="globe" className="h-full" />
        )}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 font-mono text-xs"
          aria-hidden="true"
        >
          <div ref={labels}>
            {(route?.path ?? []).map((stop, i) => (
              <span
                key={`${i}-${stop}`}
                className="absolute bg-background/75 px-1 text-foreground opacity-0"
              >
                {lib?.airports[stop].code}
              </span>
            ))}
          </div>
          <div
            ref={hover}
            className="absolute ml-2.5 mt-1.5 whitespace-nowrap bg-background/85 px-1.5 py-0.5 text-foreground opacity-0"
          />
        </div>
      </div>

      <div role="status" className="mt-3">
        {flights < 0 ? (
          <p>{finder.none}</p>
        ) : (
          <>
            <p className="flex flex-wrap gap-x-2 gap-y-1 font-display text-3xl uppercase leading-none sm:text-4xl">
              {answer.stops.map((stop, i) => (
                <span key={stop.code} className="flex gap-x-2">
                  {i > 0 && (
                    <span className="text-signal">
                      <span aria-hidden="true">→</span>
                      <span className="sr-only">to </span>
                    </span>
                  )}
                  {stop.code}
                </span>
              ))}
            </p>
            <p className="mt-2 text-sm text-foreground/90">
              {finder.result(flights, Math.round(answer.km))}{" "}
              <span className="text-muted-foreground">
                {finder.effort(answer.reached, answer.total, answer.ms)}
              </span>
            </p>
          </>
        )}
      </div>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
        {finder.note}{" "}
        <a
          href={finder.creditHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-border-strong underline-offset-4 hover:text-primary"
        >
          {finder.credit}
          <span className="sr-only"> (opens in new tab)</span>
        </a>
      </p>
    </div>
  );
}

/** A text field for an airport code or city, with suggestions once loaded. */
function AirportField({
  label,
  value,
  onPick,
  lib,
  listId,
}: {
  label: string;
  value: string;
  onPick: (code: string) => void;
  lib: Library | null;
  listId: string;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const id = useId();
  const city = lib?.airports[lib.airportIndex(value)]?.city;

  /** The airport the text names: a code, or the start of a city. */
  function match(text: string, exact: boolean): string | null {
    if (!lib) return null;
    const wanted = text.trim().toLowerCase();
    if (wanted === "") return null;
    const byCode = lib.airports.find((a) => a.code.toLowerCase() === wanted);
    if (byCode || exact) return byCode?.code ?? null;
    // airports are sorted busiest first, so London is Heathrow
    return (
      lib.airports.find((a) => a.city.toLowerCase().startsWith(wanted))?.code ??
      null
    );
  }

  function settle() {
    if (typed === null) return;
    const code = match(typed, false);
    if (code) onPick(code);
    setTyped(null);
  }

  return (
    <div className="min-w-0 sm:w-36">
      <label
        htmlFor={id}
        className="flex justify-between gap-2 font-mono text-xs text-muted-foreground"
      >
        {label}
        <span className="truncate" aria-hidden="true">
          {city}
        </span>
      </label>
      <input
        id={id}
        list={listId}
        value={typed ?? value}
        placeholder={finder.placeholder}
        autoComplete="off"
        spellCheck={false}
        onFocus={(e) => {
          loadLibrary().catch(() => {});
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const text = e.target.value;
          setTyped(text);
          const code = match(text, true);
          if (code) {
            onPick(code);
            setTyped(null);
          }
        }}
        onBlur={settle}
        onKeyDown={(e) => e.key === "Enter" && settle()}
        className="mt-1 h-11 w-full border border-border-strong bg-background/70 px-3 text-base uppercase placeholder:normal-case placeholder:text-muted-foreground"
      />
    </div>
  );
}
