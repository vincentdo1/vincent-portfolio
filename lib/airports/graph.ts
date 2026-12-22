import { AIRPORT_TABLE, ROUTE_TABLE } from "./data.ts";

/**
 * The airport graph the C++ service runs on, with the same two searches.
 * tests/airports.test.ts checks these answers against the service's own.
 */

export type Airport = {
  code: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
};

/** `hops` is BFS, `distance` is Dijkstra, as in the service's `mode` parameter. */
export type Mode = "hops" | "distance";

export type Route = {
  /** Airport indices from start to end. Empty when there's no route. */
  path: number[];
  km: number;
  /** Every airport the search reached, in the order it reached them. */
  reached: number[];
};

export const airports: Airport[] = AIRPORT_TABLE.split("\n").map((line) => {
  const [code, city, country, lat, lon] = line.split("|");
  return { code, city, country, lat: Number(lat), lon: Number(lon) };
});

const indexByCode = new Map(airports.map((a, i) => [a.code, i]));

export function airportIndex(code: string): number {
  return indexByCode.get(code) ?? -1;
}

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Outgoing routes per airport, in the service's order (it decides BFS ties). */
export const routesFrom: number[][] = ROUTE_TABLE.split("\n").map((row) => {
  const out: number[] = [];
  for (let i = 0; i < row.length; i += 2)
    out.push(ALPHABET.indexOf(row[i]) * 64 + ALPHABET.indexOf(row[i + 1]));
  return out;
});

export const routeCount = routesFrom.reduce((n, out) => n + out.length, 0);

// the mean of the polar and equatorial radii, as in AdjList::distance
const EARTH_KM = (6356.752 + 6378.137) / 2;
const RAD = Math.PI / 180;

/** Great-circle distance by the haversine formula. */
export function kmBetween(from: number, to: number): number {
  const a = airports[from];
  const b = airports[to];
  const sinLat = Math.sin(((b.lat - a.lat) * RAD) / 2);
  const sinLon = Math.sin(((b.lon - a.lon) * RAD) / 2);
  const h =
    sinLat * sinLat +
    sinLon * sinLon * Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD);
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

export function findRoute(from: number, to: number, mode: Mode): Route {
  return mode === "hops" ? bfs(from, to) : dijkstra(from, to);
}

function trace(
  from: number,
  to: number,
  cameFrom: Int16Array,
  reached: number[],
): Route {
  if (from !== to && cameFrom[to] < 0) return { path: [], km: 0, reached };
  const path = [to];
  let km = 0;
  for (let at = to; at !== from; ) {
    const previous = cameFrom[at];
    km += kmBetween(previous, at);
    path.push(previous);
    at = previous;
  }
  return { path: path.reverse(), km, reached };
}

/** Fewest flights. Stops as soon as the destination is seen. */
function bfs(from: number, to: number): Route {
  const cameFrom = new Int16Array(airports.length).fill(-1);
  const reached = [from];
  cameFrom[from] = from;
  if (from === to) return { path: [from], km: 0, reached };

  for (let head = 0; head < reached.length; head++) {
    const at = reached[head];
    for (const next of routesFrom[at]) {
      if (cameFrom[next] >= 0) continue;
      cameFrom[next] = at;
      reached.push(next);
      if (next === to) return trace(from, to, cameFrom, reached);
    }
  }
  return trace(from, to, cameFrom, reached);
}

/** Shortest distance. Equal distances settle in airport-code order. */
function dijkstra(from: number, to: number): Route {
  const cameFrom = new Int16Array(airports.length).fill(-1);
  const best = new Float64Array(airports.length).fill(Infinity);
  const reached: number[] = [];
  const heap: [km: number, airport: number][] = [[0, from]];
  best[from] = 0;
  if (from === to) return { path: [from], km: 0, reached: [from] };

  const before = (a: [number, number], b: [number, number]) =>
    a[0] !== b[0] ? a[0] < b[0] : airports[a[1]].code < airports[b[1]].code;

  const push = (item: [number, number]) => {
    let i = heap.push(item) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!before(heap[i], heap[parent])) break;
      [heap[i], heap[parent]] = [heap[parent], heap[i]];
      i = parent;
    }
  };

  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length === 0) return top;
    heap[0] = last;
    for (let i = 0; ; ) {
      const left = 2 * i + 1;
      const right = left + 1;
      let least = i;
      if (left < heap.length && before(heap[left], heap[least])) least = left;
      if (right < heap.length && before(heap[right], heap[least]))
        least = right;
      if (least === i) return top;
      [heap[i], heap[least]] = [heap[least], heap[i]];
      i = least;
    }
  };

  while (heap.length > 0) {
    const [km, at] = pop();
    if (km > best[at]) continue; // superseded by a shorter route
    reached.push(at);
    if (at === to) break;
    for (const next of routesFrom[at]) {
      const via = km + kmBetween(at, next);
      if (via < best[next]) {
        best[next] = via;
        cameFrom[next] = at;
        push([via, next]);
      }
    }
  }
  return trace(from, to, cameFrom, reached);
}
