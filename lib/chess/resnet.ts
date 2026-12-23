import { puzzle } from "../content.ts";
import { legalMoves, parseFen, toUci } from "./rules.ts";

/**
 * The two positions the ResNet is asked about, by moves left to find. There
 * are no others: a wrong move is taken back, and Black's answer to the right
 * one is forced. app/api/chess takes one of these numbers and never a
 * position, so nobody can put the model to work on something else.
 */
export const POSITIONS = {
  2: puzzle.fen,
  1: "r5rk/pp4pp/7N/8/8/8/1q3PPP/6K1 w - - 0 2", // after Qg8+ Rxg8
} as const;
export type Left = keyof typeof POSITIONS;

export type Answer = {
  /** The move it plays, such as c4g8. */
  move: string;
  /** Size of its search. 0 if the network answered without one. */
  simulations: number;
  /** How long that took on the server. */
  seconds: number;
  /** Its search's favourites, most visited first. Older servers leave it out. */
  visits: { move: string; visits: number }[];
};

const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

/**
 * Reads the chess server's reply, which is backend/app.py in the
 * playable-chess-AI repo. Null unless it names a legal move, and only fields
 * the page shows get through.
 */
export function readAnswer(reply: unknown, left: Left): Answer | null {
  if (typeof reply !== "object" || reply === null) return null;
  const { move, mcts_simulations, mcts_elapsed, mcts_visits } = reply as Record<
    string,
    unknown
  >;
  const legal = legalMoves(parseFen(POSITIONS[left])).map(toUci);
  if (typeof move !== "string" || !legal.includes(move)) return null;

  const visits = (Array.isArray(mcts_visits) ? mcts_visits : [])
    .map((v) => ({ move: String(v?.move), visits: count(v?.visits) }))
    .filter((v) => v.visits > 0 && legal.includes(v.move))
    // on a tie, the one it played comes first
    .sort(
      (a, b) => b.visits - a.visits || +(b.move === move) - +(a.move === move),
    )
    .slice(0, 4);
  return {
    move,
    simulations: count(mcts_simulations),
    seconds: count(mcts_elapsed),
    visits,
  };
}
