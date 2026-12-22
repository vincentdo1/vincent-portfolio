import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearch } from "../lib/chess/mcts.ts";
import { puzzle } from "../lib/content.ts";
import {
  forcesMate,
  isMate,
  legalMoves,
  parseFen,
  play,
  toSan,
  type Position,
} from "../lib/chess/rules.ts";

function perft(position: Position, depth: number): number {
  const moves = legalMoves(position);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(play(position, m), depth - 1), 0);
}

// Published counts: https://www.chessprogramming.org/Perft_Results. Between
// them they cover castling, en passant, promotion, pins, and double checks.
const PERFT: [name: string, fen: string, counts: number[]][] = [
  [
    "the starting position",
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    [20, 400, 8902],
  ],
  [
    "Kiwipete",
    "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    [48, 2039, 97862],
  ],
  ["position 3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812]],
  [
    "position 4",
    "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
    [6, 264, 9467],
  ],
  [
    "position 5",
    "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    [44, 1486, 62379],
  ],
];

for (const [name, fen, counts] of PERFT)
  test(`move counts match the published ones for ${name}`, () => {
    const position = parseFen(fen);
    counts.forEach((expected, i) =>
      assert.equal(perft(position, i + 1), expected, `depth ${i + 1}`),
    );
  });

test("the puzzle has exactly one solution", () => {
  const position = parseFen(puzzle.fen);
  const solutions = legalMoves(position).filter((m) =>
    forcesMate(position, m, puzzle.depth),
  );
  assert.deepEqual(
    solutions.map((m) => toSan(position, m)),
    ["Qg8+"],
  );
  assert.ok(!legalMoves(position).some((m) => forcesMate(position, m, 1)));

  const replies = legalMoves(play(position, solutions[0]));
  assert.equal(replies.length, 1, "Black's answer has to be forced");
  const last = play(play(position, solutions[0]), replies[0]);
  const mates = legalMoves(last).filter((m) => isMate(play(last, m)));
  assert.deepEqual(
    mates.map((m) => toSan(last, m)),
    ["Nf7#"],
  );
});

test("the search finds both moves of the puzzle", () => {
  for (let seed = 1; seed <= 12; seed++) {
    let position = parseFen(puzzle.fen);
    const random = seeded(seed);
    for (const expected of ["Qg8+", "Nf7#"]) {
      const search = createSearch(position, random);
      search.run(6000);
      const [best] = search.leaders(1);
      assert.equal(toSan(position, best.move), expected, `seed ${seed}`);
      position = play(position, best.move);
      position = play(position, legalMoves(position)[0] ?? 0);
    }
  }
});

function seeded(seed: number): () => number {
  let a = seed * 7919;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
