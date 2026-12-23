/**
 * All copy on the page lives here. NOTES.md has the rules for what it can
 * claim; check them, and the résumé at public/resume.pdf, before changing a
 * fact.
 */

export const site = {
  name: "Vincent Do",
  role: "Software Engineer",
  focusAreas: "Embedded / Real-time / ML",
  location: "Chicago, IL",
  home: "https://vmd306.com",
  email: "vincentdo306@gmail.com",
  github: "https://github.com/vincentdo1",
  linkedin: "https://linkedin.com/in/vincent-do-uiuc",
  chesscom: "https://www.chess.com/member/vmd306",
  chesscomHandle: "vmd306",
  resume: "/resume.pdf",
} as const;

/** Outbound destinations. */
const urls = {
  airportDemo: "https://vincentdo1.github.io/airports-paths/",
  airportRepo: "https://github.com/vincentdo1/airports-paths",
  chessDemo: "https://vincentdo1.github.io/playable-chess-AI/",
  chessRepo: "https://github.com/vincentdo1/playable-chess-AI",
  chickensDemo: "https://chickens.rakerman.com",
  sropWriteup:
    "https://cgsi.wisc.edu/2021/09/20/team-research-presents-a-new-approach-for-summer-undergraduate-research-programs/",
} as const;

/**
 * 16016 as "16,016". `toLocaleString` would do, but its first call loads the
 * browser's number formats, and that held up a slow phone for over 100 ms.
 */
const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

/** 0.034 as "34 ms", and 1.87 as "1.9 s". */
const duration = (seconds: number) =>
  seconds < 1 ? `${Math.ceil(seconds * 1000)} ms` : `${seconds.toFixed(1)} s`;

/** A two- or three-value instrument readout, rendered as a <dl> grid. */
export type Readout = { label: string; value: string };

export const intro = {
  title: "Vincent Do",
  body: "I work across hardware and software. Right now that means embedded C++ on FPGA-based hardware at Northrop Grumman; before that, real-time C++ on Linux at Boeing. In my free time, I enjoy learning anything AI-related, like reading about transformers, then building ML training pipelines with PyTorch and CUDA.",
  hook: "National Master at chess. Volleyball player winning tournaments. Trying new hobbies.",
  readout: [
    { label: "Base", value: "Chicago, IL" },
    { label: "Clearance", value: "Secret" },
    // Parked, see NOTES.md.
    // { label: "Relocation", value: "Open" },
  ] as Readout[],
} as const;

/** `id` doubles as the card's URL anchor (vmd306.com/#chess-engine). */
export type Project = {
  id: string;
  name: string;
  kicker: string;
  body: string;
  readout: Readout[];
  links: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    id: "chess-engine",
    name: "Neural network",
    kicker: "Playable chess AI",
    body: "A ResNet that plays chess in the browser, served with MCTS behind a hardened Flask API. I built the PyTorch pipeline that trained it with mixed precision on Stockfish-evaluated Lichess positions.",
    readout: [
      { label: "Params", value: "15.1M" },
      { label: "Positions", value: "393M" },
      { label: "Stack", value: "PyTorch · CUDA" },
    ],
    links: [
      { label: "Live demo", href: urls.chessDemo },
      { label: "Source", href: urls.chessRepo },
    ],
  },
  {
    id: "airport-routing",
    name: "Airports routing",
    kicker: "C++20 routing service",
    body: "A C++20 HTTP/JSON routing service over raw TCP sockets. BFS and Dijkstra search with precomputed centrality, behind a bounded request queue and a fixed worker pool. The demo runs the same C++ engine in your browser, on 500 airports and 16,379 directed routes. The numbers below come from three 15-second local load tests of the server on a larger graph.",
    readout: [
      { label: "Throughput", value: "1,650+ rps" },
      { label: "p99", value: "<120 ms" },
      { label: "Test graph", value: "986 airports" },
    ],
    links: [
      { label: "Live demo", href: urls.airportDemo },
      { label: "Source", href: urls.airportRepo },
    ],
  },
];

/**
 * The puzzle beside the chess project. The hosted ResNet answers it, and when
 * it can't, a plain search in the browser does. The copy has to say which.
 * tests/chess.test.ts checks that the puzzle has exactly one solution, and
 * that the browser's search finds it.
 */
export const puzzle = {
  fen: "r4r1k/pp4pp/7N/8/2Q5/8/1q3PPP/6K1 w - - 0 1",
  depth: 2,
  /** The square the keyboard starts on: the queen. */
  firstFocus: "c4",
  title: "White to move, mate in two",
  boardLabel: "Chess puzzle, White to move and mate in two",
  prompt:
    "White is two rooks down for a knight and still wins. Pick a piece to start.",
  ask: "Ask the ResNet",
  askAgain: "Ask again",
  reset: "Reset the board",
  note: "Or ask the ResNet, which plays from its own server. If it doesn't answer in time, a plain search in your browser steps in.",
  asking: "Asking the ResNet.",
  resnetPlays: (move: string) => `The ResNet plays ${move}.`,
  late: "The ResNet isn't answering, so this is a plain search in your browser.",
  searching: "Searching in your browser.",
  searchPlays: (move: string) => `The browser search settled on ${move}.`,
  /** Who answered, and what it took. */
  byResnet: (simulations: number, seconds: number) =>
    simulations
      ? `ResNet: ${thousands(simulations)} simulations, ${duration(seconds)}`
      : "ResNet, without a search",
  bySearch: (playouts: number) =>
    `Browser search: ${thousands(playouts)} playouts`,
  visitsLabel: "How often the search visited each move",
  visits: thousands,
  reply: (move: string, answer: string) =>
    `${move} ${answer} is forced. Now finish it.`,
  wrong: (move: string, left: number) =>
    left === 2
      ? `${move} lets Black out of it. Try again.`
      : `${move} isn't mate. Try again.`,
  solved: (move: string) =>
    `${move} Smothered mate: the king is boxed in by its own pieces.`,
} as const;

/**
 * The route finder beside the airports project. ORD to CPT because its two
 * answers differ: two flights by way of London, or four that cover less ground.
 */
export const finder = {
  start: { from: "ORD", to: "CPT", mode: "hops" },
  from: "From",
  to: "To",
  swap: "Swap the two airports",
  placeholder: "Code or city",
  unknown: "No match",
  modeLabel: "What to minimize",
  modes: { hops: "Fewest flights", distance: "Shortest distance" },
  result: (flights: number, km: number) =>
    `${flights} ${flights === 1 ? "flight" : "flights"}, ${thousands(km)} km.`,
  // "under 1", because some browsers only count whole milliseconds
  effort: (reached: number, total: number, ms: number | null) =>
    `The search reached ${reached} of ${total} airports${ms === null ? "" : ` in ${ms < 1 ? "under 1" : ms.toFixed(1)} ms`}.`,
  none: "No route: one of these airports has no flights in this data.",
  note: "This is a TypeScript version of the demo's two searches, running in your browser on the same airports and routes. Drag the globe to turn it, or pick an airport on it.",
  credit: "Routes from OpenFlights, June 2014.",
  creditHref: "https://openflights.org/data",
} as const;

export type Experience = {
  company: string;
  role: string;
  period: string;
  location: string;
  current?: boolean;
  /** Headline for the role. */
  title: string;
  body: string;
  /** Second line, where it carries facts `body` does not. */
  note?: string;
  /** Only for a third-party page that names Vincent, never a company site. */
  link?: { label: string; href: string };
  readout: Readout[];
};

/** Reverse-chronological. */
export const experiences: Experience[] = [
  {
    company: "Northrop Grumman",
    role: "Embedded Software Engineer",
    period: "Nov 2026 — Present",
    location: "Chicago, IL",
    current: true,
    title: "Embedded software",
    body: "I develop embedded C++ applications that interface with FPGA-based hardware through a shared SDK. I compare telemetry between baseline and feature builds, investigate discrepancies, and raise potential issues.",
    note: "I also flash target firmware, build SDK components for integration with application software, and validate releases on target hardware.",
    readout: [
      { label: "Platform", value: "FPGA-based" },
      { label: "Language", value: "C++" },
      { label: "Builds", value: "Podman" },
    ],
  },
  {
    company: "Boeing",
    role: "Software Engineer",
    period: "Aug 2024 — Oct 2026",
    location: "St. Louis, MO",
    title: "Real-time delivery",
    body: "Production C++ that moves real-time navigation streams into embedded flight displays. I led a Linux performance evaluation of a partner system using real-time flight data over TCP/UDP. I researched ways to modernize the system.",
    note: "I owned the message protocol, the internal SDK, and release readiness for a shared framework that 60+ modules depend on.",
    readout: [
      { label: "Modules", value: "60+" },
      { label: "Streams", value: "6+" },
      { label: "Throughput", value: "1.5× spec" },
    ],
  },
  {
    company: "Expedia Group",
    role: "SDE Intern",
    period: "May — Aug 2023",
    location: "Chicago, IL",
    title: "Backend at product scale",
    body: "GraphQL schema changes shipped to production across Kotlin microservices, unblocking new mobile booking flows. Localized search validated with frontend teams before release.",
    note: "Also shipped VIP Access badges.",
    readout: [
      { label: "Services", value: "5+" },
      { label: "Locales", value: "16" },
      { label: "Surface", value: "iOS · Android" },
    ],
  },
  {
    company: "UW–Madison",
    role: "Biomedical Researcher",
    period: "May — Aug 2021",
    location: "Madison, WI",
    title: "Gene prioritization",
    body: "Research with Professor Mark Craven. I extracted 2,893 papers from AMELIE, Stanford's biomedical literature engine. In Python and R, I narrowed the genes they implicate to Zellweger candidates with recursive traversal of the phenotype hierarchy, frequency thresholds, and chromosomal filtering.",
    link: { label: "UW–Madison write-up", href: urls.sropWriteup },
    readout: [
      { label: "Genes", value: "16,813" },
      { label: "Phenotypes", value: "169" },
      { label: "Candidates", value: "25" },
    ],
  },
];

/** Qualitative on purpose: the numbers live on the project and role cards. */
export type Capability = {
  title: string;
  body: string;
};

export const capabilities: Capability[] = [
  {
    title: "Real-time systems",
    body: "Embedded and real-time work, where a late message can mean a decision made on stale data. I spend most of my time a layer below the feature. The wire format, the SDK, the parts other teams shouldn't have to think about. I validate that layer on target hardware and trace timing or telemetry that looks wrong back to its cause.",
  },
  {
    title: "Backend and services",
    body: "Getting the data right is most of the work. I write REST and GraphQL APIs and the data processing behind them, and I check both with automated tests and mock responses before release.",
  },
  {
    title: "ML systems",
    body: "I build neural networks, train them on GPUs, and work with computer vision libraries like MediaPipe and Ultralytics. I'm fascinated by machines that mimic human perception, and making that work at scale excites me.",
  },
  {
    title: "Iteration until imperfection",
    body: "Nothing I build comes out perfect the first time, and waiting for perfect is how good work stalls. Chess taught me that early. You may not find the best move, but you still have to play one good enough to win. I ship when the tests, sanitizers, and local development environments let me defend my work.",
  },
];

/** Curated, not exhaustive: the résumé has the full list. */
export const techStack = [
  {
    label: "Languages",
    items: ["C++20", "Python", "Kotlin", "SQL"],
  },
  {
    label: "Systems",
    items: [
      "FPGA-based hardware",
      "SDK & protocol design",
      "Multithreading",
      "TCP/UDP sockets",
      "Linux",
    ],
  },
  {
    label: "Backend & infra",
    items: [
      "REST",
      "GraphQL",
      "Node.js",
      "PostgreSQL",
      "Podman",
      "Docker",
      "GitHub Actions",
      "Jenkins",
    ],
  },
  {
    label: "ML & testing",
    items: [
      "PyTorch",
      "CUDA-backed training",
      "Hugging Face",
      "Flask",
      "CMake/CTest",
      "ASan/UBSan",
    ],
  },
] as const;

export const profile = {
  lead: "I work on the layers other code depends on, like message protocols and the SDKs between software and hardware. Much of the job is validating those interfaces and tracking down failures before they reach anyone downstream.",
  offClock:
    "Away from work: chess, cooking, volleyball, and a questionable amount of time on Pokémon.",
  alsoBuilt:
    "Built Exploding Chickens with a few friends, a real-time multiplayer card game on async Node.js and MongoDB with 1600+ games played.",
  alsoBuiltHref: urls.chickensDemo,
} as const;

export const education = {
  school: "University of Illinois Urbana-Champaign",
  degree: "B.S. Computer Science & Chemistry",
  years: "2020 — 2024",
} as const;

export const contact = {
  availability:
    "Open to conversations about work across hardware, software, and ML.",
} as const;

export const notFound = {
  kicker: "Page not found",
  title: "404",
  body: "There's nothing at this address. The link may have a typo in it.",
  link: "Go to the front page",
} as const;
