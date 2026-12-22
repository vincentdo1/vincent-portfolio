import {
  inCheck,
  legalMoves,
  play,
  playRandom,
  type Move,
  type Position,
} from "./rules.ts";

/**
 * Monte Carlo tree search with random playouts and no neural network. It knows
 * the rules and the usual piece values and nothing else. The model on the live
 * demo replaces the random playouts with a trained guess.
 */

type Node = {
  position: Position;
  move: Move;
  /** Moves not tried yet. Null until the node is first expanded. */
  untried: Move[] | null;
  children: Node[];
  visits: number;
  /** Total score, from the point of view of the side that moved here. */
  score: number;
  /** Score when the game ends here, for the side that moved here. */
  final: number | null;
};

/** Half-moves a playout runs before it's scored by material. */
const PLAYOUT = 10;
const EXPLORE = 0.9;
const VALUES = [0, 1, 3, 3, 5, 9, 0];

/** Material for the side to move, squashed into -1 to 1. */
function material({ board, side }: Position): number {
  let sum = 0;
  for (let square = 0; square < 120; square++) {
    const piece = board[square];
    if (piece !== 0) sum += piece > 0 ? VALUES[piece] : -VALUES[-piece];
  }
  return Math.tanh((sum * side) / 8);
}

export type Tally = { move: Move; visits: number };

export function createSearch(root: Position, random: () => number) {
  const node = (position: Position, move: Move): Node => ({
    position,
    move,
    untried: null,
    children: [],
    visits: 0,
    score: 0,
    final: null,
  });
  const top = node(root, 0);

  function expand(at: Node): Move[] {
    if (!at.untried) {
      at.untried = legalMoves(at.position);
      if (at.untried.length === 0) at.final = inCheck(at.position) ? 1 : 0;
      // shuffled, so moves aren't tried in board order
      for (let i = at.untried.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [at.untried[i], at.untried[j]] = [at.untried[j], at.untried[i]];
      }
    }
    return at.untried;
  }

  /** Random moves from here, scored for the side that moved here. */
  function playout(start: Position): number {
    let position = start;
    for (let ply = 0; ply < PLAYOUT; ply++) {
      const next = playRandom(position, random);
      if (!next) {
        const lost = inCheck(position) ? 1 : 0;
        return position.side === start.side ? lost : -lost;
      }
      position = next;
    }
    const value = material(position);
    return position.side === start.side ? -value : value;
  }

  function step() {
    const path = [top];
    let at = top;
    // walk down through nodes whose moves have all been tried
    while (expand(at).length === 0 && at.final === null) {
      const log = Math.log(at.visits);
      let best = at.children[0];
      let bestBound = -Infinity;
      for (const child of at.children) {
        const bound =
          child.score / child.visits + EXPLORE * Math.sqrt(log / child.visits);
        if (bound > bestBound) {
          bestBound = bound;
          best = child;
        }
      }
      at = best;
      path.push(at);
    }
    if (at.final === null) {
      const move = at.untried!.pop()!;
      const child = node(play(at.position, move), move);
      at.children.push(child);
      path.push(child);
      expand(child);
      at = child;
    }
    let result = at.final ?? playout(at.position);
    for (let i = path.length - 1; i >= 0; i--) {
      path[i].visits++;
      path[i].score += result;
      result = -result;
    }
  }

  return {
    /** Runs `n` more playouts. */
    run(n: number) {
      for (let i = 0; i < n; i++) step();
    },
    get playouts() {
      return top.visits;
    },
    /** The most visited moves, best first. */
    leaders(n: number): Tally[] {
      return top.children
        .map(({ move, visits }) => ({ move, visits }))
        .sort((a, b) => b.visits - a.visits)
        .slice(0, n);
    },
  };
}
