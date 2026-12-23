"use client";

import { RotateCcw, Search } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { button } from "@/components/button";
import { FieldSlot } from "@/components/field/field-slot";
import { Piece, PIECE_NAMES } from "@/components/work/pieces";
import { askResnet } from "@/lib/chess/ask";
import { createSearch } from "@/lib/chess/mcts";
import {
  forcesMate,
  isMate,
  legalMoves,
  moveFrom,
  moveTo,
  parseFen,
  play,
  squareAt,
  squareName,
  toSan,
  toUci,
  type Move,
  type Position,
} from "@/lib/chess/rules";
import { puzzle } from "@/lib/content";
import { savesData } from "@/lib/field/device";
import { setThinking } from "@/lib/field/globe-view";

const START = parseFen(puzzle.fen);

/** Board squares in reading order, a8 first. */
const SQUARES = Array.from(
  { length: 64 },
  (_, i) => (7 - (i >> 3)) * 16 + (i & 7),
);

/** Pieces keep their identity between moves, so a move can slide. */
type Man = { id: number; piece: number; square: number };
const START_MEN: Man[] = SQUARES.filter((s) => START.board[s] !== 0).map(
  (square, id) => ({ id, piece: START.board[square], square }),
);

type Game = {
  position: Position;
  men: Man[];
  /** Moves left to find: 2 at the start, 0 once it's mate. */
  left: 2 | 1 | 0;
  last: Move | null;
};
const NEW_GAME: Game = {
  position: START,
  men: START_MEN,
  left: puzzle.depth,
  last: null,
};

function advance(game: Game, move: Move): Game {
  const from = moveFrom(move);
  const to = moveTo(move);
  return {
    ...game,
    position: play(game.position, move),
    men: game.men
      .filter((man) => man.square !== to)
      .map((man) => (man.square === from ? { ...man, square: to } : man)),
    last: move,
  };
}

/** `visits` is 0 when the ResNet names its move without the counts. */
type Tally = { san: string; move: Move; visits: number };

/** The search runs in slices, so the page stays responsive. */
const SLICE_MS = 7;
/** Playouts per frame at most, so the search is slow enough to watch. */
const PER_FRAME = 45;
/**
 * How long someone who asked the ResNet waits before the browser's own search
 * takes over. Most never wait: it's asked when the board comes into view.
 */
const PATIENCE_MS = 3500;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * A mate in two to solve by hand, or to hand to the hosted ResNet. When that
 * doesn't answer in time, a small tree search in the browser does it instead.
 */
export function ChessPuzzle() {
  const [game, setGame] = useState(NEW_GAME);
  const [picked, setPicked] = useState<number | null>(null);
  const [cursor, setCursor] = useState(() => squareAt(puzzle.firstFocus));
  const [message, setMessage] = useState<string>(puzzle.prompt);
  const [tallies, setTallies] = useState<Tally[]>([]);
  /** Which of the two answered last, in words. */
  const [credit, setCredit] = useState<string | null>(null);
  const [busy, setBusy] = useState<"search" | "reply" | null>(null);
  const run = useRef(0); // bumped to cancel whatever is in progress
  const board = useRef<HTMLDivElement>(null);

  const stop = useCallback(() => {
    run.current++;
    setThinking(false);
  }, []);
  useEffect(() => stop, [stop]);

  // Asked before anyone clicks, so the answers are here by then, and a server
  // that was asleep gets a head start.
  useEffect(() => {
    if (!board.current || savesData()) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      // in turn, because the server works on one position at a time
      void askResnet(2).then((first) => first && askResnet(1));
    });
    observer.observe(board.current);
    return () => observer.disconnect();
  }, []);

  const targets =
    picked === null
      ? []
      : legalMoves(game.position).filter((m) => moveFrom(m) === picked);

  function reset() {
    stop();
    setGame(NEW_GAME);
    setPicked(null);
    setTallies([]);
    setCredit(null);
    setBusy(null);
    setMessage(puzzle.prompt);
  }

  /** Plays White's move and Black's answer. Resolves to the game after both. */
  async function commit(
    current: Game,
    move: Move,
    ticket: number,
  ): Promise<Game | null> {
    const san = toSan(current.position, move);
    const after = advance(current, move);
    setPicked(null);
    setTallies([]);
    setGame(after);

    if (isMate(after.position)) {
      const done: Game = { ...after, left: 0 };
      setGame(done);
      setMessage(puzzle.solved(san));
      setBusy(null);
      return done;
    }

    setBusy("reply");
    if (!forcesMate(current.position, move, current.left)) {
      setMessage(puzzle.wrong(san, current.left));
      await wait(1100);
      if (run.current !== ticket) return null;
      setGame(current);
      setBusy(null);
      return null;
    }

    const [reply] = legalMoves(after.position);
    await wait(650);
    if (run.current !== ticket) return null;
    setMessage(puzzle.reply(san, toSan(after.position, reply)));
    const next: Game = { ...advance(after, reply), left: 1 };
    setGame(next);
    setBusy(null);
    return next;
  }

  function choose(square: number) {
    if (busy || game.left === 0) return;
    setCursor(square);
    const move = targets.find((m) => moveTo(m) === square);
    if (move !== undefined) {
      stop();
      setCredit(null);
      void commit(game, move, run.current);
    } else {
      const own = game.position.board[square] * game.position.side > 0;
      setPicked(own && square !== picked ? square : null);
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowUp: 16, ArrowDown: -16, ArrowLeft: -1, ArrowRight: 1 }[
      event.key
    ];
    if (event.key === "Escape") setPicked(null);
    if (step === undefined) return;
    event.preventDefault();
    const next = cursor + step;
    if (next & 0x88) return;
    setCursor(next);
    board.current
      ?.querySelector<HTMLElement>(`[data-square="${next}"]`)
      ?.focus();
  }

  /** What the ResNet plays here, or null if it can't say in time. */
  async function consult(game: Game, ticket: number): Promise<Move | null> {
    if (game.left === 0) return null;
    const [answer] = await Promise.all([
      Promise.race([askResnet(game.left), wait(PATIENCE_MS).then(() => null)]),
      wait(700), // an answer that's already here still gets asked for
    ]);
    if (!answer || run.current !== ticket) return null;

    const legal = legalMoves(game.position);
    const named = answer.visits.length
      ? answer.visits
      : [{ move: answer.move, visits: 0 }];
    setCredit(puzzle.byResnet(answer.simulations, answer.seconds));
    setTallies(
      named.flatMap(({ move: uci, visits }) => {
        const move = legal.find((m) => toUci(m) === uci);
        if (move === undefined) return [];
        return { move, visits, san: toSan(game.position, move) };
      }),
    );
    return legal.find((m) => toUci(m) === answer.move) ?? null;
  }

  /** Searches one position here, and resolves to the move it settled on. */
  function think(position: Position, ticket: number): Promise<Move | null> {
    const search = createSearch(position, Math.random);
    return new Promise((done) => {
      let shown = 0;
      const frame = (now: number) => {
        if (run.current !== ticket) return done(null);
        const until = performance.now() + SLICE_MS;
        for (let n = 0; n < PER_FRAME && performance.now() < until; n += 5)
          search.run(5);

        const leaders = search.leaders(4);
        const share = leaders[0].visits / search.playouts;
        const settled =
          (search.playouts >= 1000 && share > 0.6) || search.playouts >= 12_000;
        if (settled || now - shown > 90) {
          shown = now;
          setCredit(puzzle.bySearch(search.playouts));
          setTallies(
            leaders.map((t) => ({ ...t, san: toSan(position, t.move) })),
          );
        }
        if (settled) done(leaders[0].move);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  async function solve() {
    if (busy) return;
    stop();
    const ticket = run.current;
    let current: Game | null = game.left === 0 ? NEW_GAME : game;
    let resnet = true; // until it's late once
    setGame(current);
    setPicked(null);
    setCredit(null);
    while (current && current.left > 0) {
      setBusy("search");
      setThinking(true);
      let move: Move | null = null;
      if (resnet) {
        setMessage(puzzle.asking);
        move = await consult(current, ticket);
        if (run.current !== ticket) return;
        resnet = move !== null;
        if (!resnet) setMessage(puzzle.late);
      } else setMessage(puzzle.searching);
      move ??= await think(current.position, ticket);
      setThinking(false);
      if (move === null) return;
      const san = toSan(current.position, move);
      setMessage(resnet ? puzzle.resnetPlays(san) : puzzle.searchPlays(san));
      await wait(900);
      if (run.current !== ticket) return;
      current = await commit(current, move, ticket);
      if (current && current.left > 0) await wait(900);
      if (run.current !== ticket) return;
    }
  }

  const most = Math.max(0, ...tallies.map((t) => t.visits));

  return (
    <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="relative">
        {/* the brain fills the space behind the board and shows through it */}
        <FieldSlot
          shape="brain"
          className="absolute -inset-y-[4%] inset-x-[1%]"
        />

        <div
          ref={board}
          role="grid"
          aria-label={puzzle.boardLabel}
          onKeyDown={onKeyDown}
          className="relative grid aspect-square border border-border-strong"
        >
          {Array.from({ length: 8 }, (_, row) => (
            <div key={row} role="row" className="grid grid-cols-8">
              {SQUARES.slice(row * 8, row * 8 + 8).map((square) => {
                const piece = game.position.board[square];
                const dark = ((square >> 4) + square) % 2 === 0;
                const isTarget = targets.some((m) => moveTo(m) === square);
                const isLast =
                  game.last !== null &&
                  (moveFrom(game.last) === square ||
                    moveTo(game.last) === square);
                return (
                  <button
                    key={square}
                    type="button"
                    role="gridcell"
                    data-square={square}
                    tabIndex={square === cursor ? 0 : -1}
                    aria-selected={square === picked}
                    aria-label={`${squareName(square)}${
                      piece
                        ? `, ${piece > 0 ? "white" : "black"} ${PIECE_NAMES[Math.abs(piece)]}`
                        : ""
                    }${isTarget ? ", can move here" : ""}`}
                    onClick={() => choose(square)}
                    className={`relative focus-visible:z-10 focus-visible:-outline-offset-2 ${
                      square === picked
                        ? "bg-primary/35"
                        : isLast
                          ? "bg-signal/25"
                          : dark
                            ? "bg-card/60"
                            : "bg-primary/14"
                    } ${busy ? "cursor-default" : "cursor-pointer"}`}
                  >
                    {isTarget && (
                      <span
                        className={`absolute rounded-full ${
                          piece
                            ? "inset-[6%] border-2 border-primary"
                            : "inset-[36%] bg-primary"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* the moves the search is weighing, thicker the more it visits them */}
          <svg
            viewBox="0 0 8 8"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {tallies
              .map((t, i) => {
                const [x1, y1, x2, y2] = [
                  moveFrom(t.move),
                  moveTo(t.move),
                ].flatMap((s) => [(s & 7) + 0.5, 7.5 - (s >> 4)]);
                const share = most ? t.visits / most : 1;
                return (
                  <g
                    key={t.san}
                    className={i === 0 ? "text-signal" : "text-primary"}
                    stroke="currentColor"
                    fill="currentColor"
                    opacity={i === 0 ? 0.95 : 0.25 + share * 0.5}
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      strokeWidth={0.03 + share * 0.09}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={x2}
                      cy={y2}
                      r={0.08 + share * 0.09}
                      stroke="none"
                    />
                  </g>
                );
              })
              .reverse()}
          </svg>

          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            {game.men.map((man) => (
              <div
                key={man.id}
                className="absolute left-0 top-0 h-1/8 w-1/8 p-[1%] transition-transform duration-300 ease-out"
                style={{
                  transform: `translate(${(man.square & 7) * 100}%, ${(7 - (man.square >> 4)) * 100}%)`,
                }}
              >
                <Piece piece={man.piece} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative">
        <p className="font-display text-3xl uppercase leading-[0.95]">
          {puzzle.title}
        </p>
        <p role="status" className="mt-3 min-h-15 text-sm leading-relaxed">
          {message}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={solve}
            // not `disabled`, which would take the keyboard's focus away
            aria-disabled={busy !== null}
            className={`${button.outline} aria-disabled:opacity-50`}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            {game.left === 0 ? puzzle.askAgain : puzzle.ask}
          </button>
          {(game !== NEW_GAME || busy) && (
            <button
              type="button"
              onClick={reset}
              className={`${button.outline} px-4 sm:px-4`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">{puzzle.reset}</span>
            </button>
          )}
        </div>

        <p
          className={`mt-5 text-muted-foreground ${credit ? "font-mono text-xs" : "text-sm leading-relaxed"}`}
        >
          {credit ?? puzzle.note}
        </p>
        {most > 0 && (
          <table
            aria-label={puzzle.visitsLabel}
            className="mt-1 w-full border-separate border-spacing-y-1 font-mono text-xs"
          >
            <tbody>
              {tallies.map((t, i) => (
                <tr key={t.san}>
                  <th scope="row" className="pr-2 text-left font-normal">
                    {t.san}
                  </th>
                  <td className="w-full pr-2">
                    <span
                      className={`block h-2 min-w-px origin-left animate-[grow_0.5s_ease-out] rounded-r-sm ${i === 0 ? "bg-signal" : "bg-(--field)"}`}
                      style={{ width: `${(t.visits / most) * 100}%` }}
                    />
                  </td>
                  <td className="text-right tabular-nums">
                    {puzzle.visits(t.visits)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
