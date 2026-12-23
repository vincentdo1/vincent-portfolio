/**
 * The rules of chess, small enough to ship with the page. Move counts are
 * checked against published perft results in tests/chess.test.ts.
 *
 * The board is 0x88: square = rank × 16 + file, with a1 = 0, so a square is
 * off the board exactly when `square & 0x88` is set.
 */

/** Positive for White, negative for Black. */
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export type Position = {
  board: Int8Array;
  /** Whose move it is: 1 for White, -1 for Black. */
  side: number;
  /** Castling rights still held: 1 K, 2 Q, 4 k, 8 q. */
  castling: number;
  /** The square a pawn can capture onto en passant, or -1. */
  enPassant: number;
  /** Where the kings stand, White then Black. */
  kings: [number, number];
};

/** from, to in bits 7 to 13, and the piece a pawn becomes in bits 14 up. */
export type Move = number;
export const moveFrom = (m: Move) => m & 127;
export const moveTo = (m: Move) => (m >> 7) & 127;
const movePromotion = (m: Move) => m >> 14;
const encode = (from: number, to: number, promotion = 0): Move =>
  from | (to << 7) | (promotion << 14);

const LETTERS = " pnbrqk";
const DIAGONAL = [15, 17, -15, -17];
const STRAIGHT = [1, -1, 16, -16];
const EVERY = [...DIAGONAL, ...STRAIGHT];
const JUMPS = [14, 18, 31, 33, -14, -18, -31, -33];

const A1 = 0;
const E1 = 4;
const H1 = 7;
const A8 = 112;
const E8 = 116;
const H8 = 119;
/** Rights lost when a piece leaves, or is taken on, a home square. */
const LOSES: Record<number, number> = {
  [A1]: 2,
  [E1]: 3,
  [H1]: 1,
  [A8]: 8,
  [E8]: 12,
  [H8]: 4,
};

export function squareName(square: number): string {
  return "abcdefgh"[square & 7] + ((square >> 4) + 1);
}

export function squareAt(name: string): number {
  return "abcdefgh".indexOf(name[0]) + (Number(name[1]) - 1) * 16;
}

export function parseFen(fen: string): Position {
  const [rows, side, castling, enPassant] = fen.split(" ");
  const board = new Int8Array(128);
  const kings: [number, number] = [0, 0];
  rows.split("/").forEach((row, i) => {
    let square = (7 - i) * 16;
    for (const c of row) {
      if (c >= "1" && c <= "8") {
        square += Number(c);
        continue;
      }
      const kind = LETTERS.indexOf(c.toLowerCase());
      const white = c !== c.toLowerCase();
      if (kind === KING) kings[white ? 0 : 1] = square;
      board[square++] = white ? kind : -kind;
    }
  });
  return {
    board,
    side: side === "w" ? 1 : -1,
    castling: [..."KQkq"].reduce(
      (bits, c, i) => bits | (castling.includes(c) ? 1 << i : 0),
      0,
    ),
    enPassant: enPassant === "-" ? -1 : squareAt(enPassant),
    kings,
  };
}

/** Whether `by` attacks a square. */
function attacked(board: Int8Array, square: number, by: number): boolean {
  // a pawn attacks forward, so look for one behind
  for (const d of [15, 17]) {
    const from = square - d * by;
    if (!(from & 0x88) && board[from] === PAWN * by) return true;
  }
  for (const d of JUMPS) {
    const from = square + d;
    if (!(from & 0x88) && board[from] === KNIGHT * by) return true;
  }
  for (let i = 0; i < 8; i++) {
    const d = EVERY[i];
    const slider = i < 4 ? BISHOP : ROOK;
    for (let from = square + d, near = true; !(from & 0x88); from += d) {
      const piece = board[from] * by;
      if (piece === slider || piece === QUEEN || (near && piece === KING))
        return true;
      if (board[from] !== 0) break;
      near = false;
    }
  }
  return false;
}

export function inCheck({ board, side, kings }: Position): boolean {
  return attacked(board, kings[side > 0 ? 0 : 1], -side);
}

/** The position after a move. The original is left alone. */
export function play(position: Position, move: Move): Position {
  const { side } = position;
  const board = position.board.slice();
  const kings: [number, number] = [position.kings[0], position.kings[1]];
  const from = moveFrom(move);
  const to = moveTo(move);
  const piece = board[from];
  const kind = piece * side;

  board[from] = 0;
  board[to] = movePromotion(move) * side || piece;
  let enPassant = -1;
  if (kind === PAWN) {
    if (to === position.enPassant) board[to - 16 * side] = 0;
    if (Math.abs(to - from) === 32) enPassant = (from + to) >> 1;
  } else if (kind === KING) {
    kings[side > 0 ? 0 : 1] = to;
    if (to - from === 2) {
      board[to - 1] = board[to + 1];
      board[to + 1] = 0;
    } else if (from - to === 2) {
      board[to + 1] = board[to - 2];
      board[to - 2] = 0;
    }
  }
  return {
    board,
    side: -side,
    castling: position.castling & ~(LOSES[from] ?? 0) & ~(LOSES[to] ?? 0),
    enPassant,
    kings,
  };
}

/** Every move by the rules of movement, including ones that expose the king. */
function candidates(position: Position): Move[] {
  const { board, side, castling, enPassant } = position;
  const moves: Move[] = [];

  const pawn = (from: number, to: number) => {
    const rank = to >> 4;
    if (rank === 0 || rank === 7)
      for (let kind = QUEEN; kind >= KNIGHT; kind--)
        moves.push(encode(from, to, kind));
    else moves.push(encode(from, to));
  };

  for (let from = 0; from < 128; from++) {
    if (from & 0x88) {
      from += 7;
      continue;
    }
    const kind = board[from] * side;
    if (kind <= 0) continue;

    if (kind === PAWN) {
      const ahead = from + 16 * side;
      if (!(ahead & 0x88) && board[ahead] === 0) {
        pawn(from, ahead);
        const home = side > 0 ? 1 : 6;
        const two = ahead + 16 * side;
        if (from >> 4 === home && board[two] === 0)
          moves.push(encode(from, two));
      }
      for (const d of [15, 17]) {
        const to = from + d * side;
        if (to & 0x88) continue;
        if (board[to] * side < 0 || to === enPassant) pawn(from, to);
      }
      continue;
    }

    const steps =
      kind === KNIGHT
        ? JUMPS
        : kind === BISHOP
          ? DIAGONAL
          : kind === ROOK
            ? STRAIGHT
            : EVERY;
    const slides = kind === BISHOP || kind === ROOK || kind === QUEEN;
    for (const d of steps)
      for (let to = from + d; !(to & 0x88); to += d) {
        if (board[to] * side <= 0) moves.push(encode(from, to));
        if (!slides || board[to] !== 0) break;
      }

    if (kind === KING) {
      const [short, long] = side > 0 ? [1, 2] : [4, 8];
      const clear = (...squares: number[]) =>
        squares.every((s) => board[s] === 0);
      const safe = (...squares: number[]) =>
        squares.every((s) => !attacked(board, s, -side));
      if (
        castling & short &&
        clear(from + 1, from + 2) &&
        safe(from, from + 1, from + 2)
      )
        moves.push(encode(from, from + 2));
      if (
        castling & long &&
        clear(from - 1, from - 2, from - 3) &&
        safe(from, from - 1, from - 2)
      )
        moves.push(encode(from, from - 2));
    }
  }
  return moves;
}

/** Whether the side that just moved left its own king in check. */
function exposed({ board, side, kings }: Position): boolean {
  return attacked(board, kings[side > 0 ? 1 : 0], side);
}

export function legalMoves(position: Position): Move[] {
  return candidates(position).filter((m) => !exposed(play(position, m)));
}

/**
 * The position after a random legal move, or null when there isn't one. Much
 * faster than picking from `legalMoves`, which has to check every move.
 */
export function playRandom(
  position: Position,
  random: () => number,
): Position | null {
  const moves = candidates(position);
  while (moves.length > 0) {
    const i = Math.floor(random() * moves.length);
    const after = play(position, moves[i]);
    if (!exposed(after)) return after;
    moves[i] = moves[moves.length - 1];
    moves.pop();
  }
  return null;
}

export function isMate(position: Position): boolean {
  return inCheck(position) && legalMoves(position).length === 0;
}

/** Whether a move forces mate within `depth` moves by the same side. */
export function forcesMate(
  position: Position,
  move: Move,
  depth: number,
): boolean {
  const after = play(position, move);
  const replies = legalMoves(after);
  if (replies.length === 0) return inCheck(after);
  if (depth <= 1) return false;
  return replies.every((reply) => {
    const next = play(after, reply);
    return legalMoves(next).some((m) => forcesMate(next, m, depth - 1));
  });
}

/** A move the way engines write it, such as c4g8, or e7e8q to promote. */
export function toUci(move: Move): string {
  const promotion = movePromotion(move);
  return (
    squareName(moveFrom(move)) +
    squareName(moveTo(move)) +
    (promotion ? LETTERS[promotion] : "")
  );
}

/** A move in standard notation, such as Qg8+ or Rxg8. */
export function toSan(position: Position, move: Move): string {
  const { board, side } = position;
  const from = moveFrom(move);
  const to = moveTo(move);
  const kind = board[from] * side;
  const after = play(position, move);
  const mark = isMate(after) ? "#" : inCheck(after) ? "+" : "";
  if (kind === KING && Math.abs(to - from) === 2)
    return (to > from ? "O-O" : "O-O-O") + mark;

  const takes = board[to] !== 0 || (kind === PAWN && to === position.enPassant);
  if (kind === PAWN) {
    const promotion = movePromotion(move);
    return (
      (takes ? squareName(from)[0] + "x" : "") +
      squareName(to) +
      (promotion ? "=" + LETTERS[promotion].toUpperCase() : "") +
      mark
    );
  }
  // name the file, rank, or both when another such piece could go there too
  const rivals = legalMoves(position)
    .filter(
      (m) =>
        moveTo(m) === to &&
        moveFrom(m) !== from &&
        board[moveFrom(m)] === board[from],
    )
    .map(moveFrom);
  let origin = "";
  if (rivals.length > 0) {
    const name = squareName(from);
    if (rivals.every((r) => (r & 7) !== (from & 7))) origin = name[0];
    else if (rivals.every((r) => r >> 4 !== from >> 4)) origin = name[1];
    else origin = name;
  }
  return (
    LETTERS[kind].toUpperCase() +
    origin +
    (takes ? "x" : "") +
    squareName(to) +
    mark
  );
}
