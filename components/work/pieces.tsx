import { KNIGHT_OUTLINE, smoothOutline } from "@/lib/field/knight-outline";

/** Chess pieces drawn for this page, on a 40 × 40 grid. */

const BASE = "M10 29.5h20v4.5H10z";
const round = (n: number) => Math.round(n * 10) / 10;

const knight = `M${smoothOutline(KNIGHT_OUTLINE, 3)
  .map(([x, y]) => `${round(21.4 + x * 9.8)} ${round(18.6 - y * 9.6)}`)
  .join("L")}z`;

/** Indexed like the kinds in lib/chess/rules.ts, from 1 for a pawn. */
const SHAPES = [
  "",
  `M20 9.5a5.4 5.4 0 0 1 3.3 9.7c2.7 1.6 4 4.6 4.6 8.3H12.1c.6-3.7 1.9-6.7 4.6-8.3A5.4 5.4 0 0 1 20 9.5z${BASE}`,
  `${knight}${BASE}`,
  `M20 5.5a2.4 2.4 0 0 1 1.5 4.3c4 2.7 6.3 6.3 6.3 9.9 0 3.1-1.5 5.7-3.5 7.8h-8.6c-2-2.1-3.5-4.7-3.5-7.8 0-3.6 2.3-7.2 6.3-9.9A2.4 2.4 0 0 1 20 5.5z${BASE}`,
  `M11 8h4.4v3h2.4V8h4.4v3h2.4V8H29v7.4L26.2 18v9.5H13.8V18L11 15.400z${BASE}`,
  `M8.200 10.500l5 8.200 2-11 4.800 10 4.800-10 2 11 5-8.200L28.600 27.500H11.400z${BASE}`,
  `M18.400 4.500h3.200v2.900h2.900v3.200h-2.900v3c5.700-1.500 10.300 1 10.300 5.700 0 3.200-2 5.900-4.600 8.200H12.700c-2.600-2.300-4.600-5-4.600-8.200 0-4.700 4.600-7.200 10.300-5.700v-3h-2.900V7.400h2.900z${BASE}`,
];

export const PIECE_NAMES = [
  "",
  "pawn",
  "knight",
  "bishop",
  "rook",
  "queen",
  "king",
];

/** `piece` as on the board: positive for White, negative for Black. */
export function Piece({ piece }: { piece: number }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
      <path
        d={SHAPES[Math.abs(piece)]}
        strokeWidth="1.6"
        strokeLinejoin="round"
        className={
          piece > 0
            ? "fill-foreground stroke-background"
            : "fill-background stroke-primary"
        }
      />
    </svg>
  );
}
