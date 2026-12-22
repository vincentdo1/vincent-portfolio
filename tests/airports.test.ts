import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { facing, isLand, turn, airportPoints } from "../lib/airports/globe.ts";
import {
  airportIndex,
  airports,
  findRoute,
  routeCount,
  routesFrom,
  type Mode,
} from "../lib/airports/graph.ts";

/**
 * 300 random pairs answered by the C++ service's own AdjList code, compiled
 * from github.com/vincentdo1/airports-paths with its data/*500.txt files:
 * from and to, its BFS path, its Dijkstra path, and the shortest distance.
 */
const answers = readFileSync(
  new URL("./fixtures/service-routes.txt", import.meta.url),
  "utf8",
)
  .trim()
  .split("\n")
  .map((line) => {
    const [ends, hops, distance, km] = line.split("|").map((s) => s.trim());
    const [from, to] = ends.split(" ");
    return { from, to, hops, distance, km: Number(km) };
  });

const codes = (path: number[]) => path.map((i) => airports[i].code).join(" ");
const ask = (from: string, to: string, mode: Mode) =>
  findRoute(airportIndex(from), airportIndex(to), mode);

test("the graph is the one the page describes", () => {
  assert.equal(airports.length, 500);
  assert.equal(routeCount, 16_379);
});

test("a pair without a route has an end without flights, as the page says", () => {
  const busy = new Set(routesFrom.flatMap((out, i) => (out.length ? [i] : [])));
  const idle = airports.findIndex((_, i) => !busy.has(i));
  // a search for an airport nothing flies to reaches all that can be reached
  for (const from of busy)
    assert.deepEqual(new Set(findRoute(from, idle, "hops").reached), busy);
  assert.deepEqual(findRoute(idle, [...busy][0], "hops").path, []);
});

test("both searches give the paths the C++ service gives", () => {
  for (const { from, to, hops, distance, km } of answers) {
    assert.equal(codes(ask(from, to, "hops").path), hops, `${from} ${to}`);
    const shortest = ask(from, to, "distance");
    assert.equal(codes(shortest.path), distance, `${from} ${to}`);
    // coordinates are stored to three decimals, so allow a little drift
    if (distance) assert.ok(Math.abs(shortest.km - km) < 1, `${from} ${to}`);
  }
});

test("an airport with no departures has no route out", () => {
  const { path, reached } = ask("MUN", "ORD", "hops");
  assert.deepEqual(path, []);
  assert.deepEqual(reached, [airportIndex("MUN")]);
});

test("the land mask puts land and sea where they are", () => {
  const land: [string, number, number][] = [
    ["Chicago", 41.5, -88.5],
    ["the Sahara", 23, 10],
    ["Siberia", 62, 100],
    ["Antarctica", -85, 0],
  ];
  const sea: [string, number, number][] = [
    ["the mid-Atlantic", 30, -45],
    ["the Pacific", 0, -150],
    // Fiji crosses 180°, which once drew a line of land around the world
    ["the South Atlantic at Fiji's latitude", -17.5, -20],
  ];
  for (const [name, lat, lon] of land) assert.ok(isLand(lat, lon), name);
  for (const [name, lat, lon] of sea) assert.ok(!isLand(lat, lon), name);
});

test("facing a route puts both ends on the near side", () => {
  for (const { from, to } of answers) {
    const a = airportIndex(from);
    const b = airportIndex(to);
    const { pitch, yaw } = facing([a, b]);
    const [za, zb] = [a, b].map((i) => turn(airportPoints[i], pitch, yaw)[2]);
    // two airports nearly opposite each other can't both be in front
    assert.ok(Math.max(za, zb) > 0 && za + zb > -0.1, `${from} ${to}`);
  }
});
