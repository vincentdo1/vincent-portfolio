/**
 * Single source of truth for portfolio content.
 * Every metric here must be real and defensible, and should appear
 * in exactly one place on the page.
 *
 * Figures were verified against resume 12.0 (2026-08). If the résumé
 * changes, update here first — the intro, the project cards, and the role
 * cards all lean on these few numbers.
 *
 * The Northrop Grumman role (Nov 2026) is newer than resume 12.0 and came from
 * Vincent directly. Two rules for it:
 *
 * - Keep it generic. No program, customer, or platform names, and no radio or
 *   RF framing: the page has to read to NVIDIA, FPGA trading firms, and
 *   Applied Intuition/Materials as well as to defense.
 * - Claim only what he does. He writes C++ against a shared SDK and debugs
 *   into it. He uses the firmware but does not write it, so "firmware" must
 *   not appear as his work.
 *
 * Voice: first person, plain, specific. No em-dash appositives, no closing
 * aphorisms, no rule-of-three lists. If a sentence could sit on any engineer's
 * site, it does not belong on this one.
 */

export const site = {
  name: "Vincent Do",
  role: "Software Engineer",
  focusAreas: "Embedded / Real-time / ML",
  location: "Chicago, IL",
  email: "vincentdo306@gmail.com",
  github: "https://github.com/vincentdo1",
  githubHandle: "vincentdo1",
  linkedin: "https://linkedin.com/in/vincent-do-uiuc",
  linkedinHandle: "vincent-do-uiuc",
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

/** A two- or three-value instrument readout, rendered as a <dl> grid. */
export type Readout = { label: string; value: string };

/**
 * The opening screen. One stable <h1> for the whole page.
 *
 * This used to be stage 00 of a six-stage sticky sequence that consumed ~630vh
 * before any normal-flow content. The sequence is gone: everything below is
 * ordinary anchored sections, and this is the single animated screen that
 * survives from it.
 */
export const intro = {
  title: "Vincent Do",
  body: "I work across hardware and software. Right now that means embedded C++ on FPGA-based hardware at Northrop Grumman; before that, real-time C++ on Linux at Boeing. In my free time, I enjoy learning anything AI-related, like reading about transformers, then building ML training pipelines with CUDA.",
  hook: "National Master at chess. Volleyball player winning tournaments. Experimenting new hobbies.",
  readout: [
    { label: "Base", value: "Chicago, IL" },
    { label: "Clearance", value: "Secret" },
    // TODO: bring back when Vincent wants to signal a move. Hidden for now so
    // coworkers don't read the page as a job search. The contact section's
    // "open to relocation" is parked the same way.
    // { label: "Relocation", value: "Open" },
  ] as Readout[],
} as const;

/**
 * Flagship projects, first thing after the intro.
 *
 * These carry their own destinations and `id` anchors so a recruiter can be
 * linked straight to one. They live above `experiences` deliberately: the
 * projects are the part interviewers actually bring up.
 *
 * The point field behind the page is decoration and is driven per *section*,
 * not per card, so nothing here carries a shape. See `lib/three/field.ts`.
 */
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
    body: "A ResNet–LSTM that plays chess in the browser, served with alpha-beta search behind a hardened Flask API. Its CUDA mixed-precision pipeline processed roughly 393M positions.",
    readout: [
      { label: "Params", value: "15.1M" },
      { label: "Speedup", value: "60×" },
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
    body: "A C++20 HTTP/JSON routing service over raw TCP sockets. BFS and Dijkstra search with precomputed centrality with a fixed worker pool and a bounded request queue.",
    readout: [
      { label: "Throughput", value: "1,650+ rps" },
      { label: "p99", value: "<120 ms" },
      { label: "Graph", value: "16,379 routes" },
    ],
    links: [
      { label: "Live demo", href: urls.airportDemo },
      { label: "Source", href: urls.airportRepo },
    ],
  },
];

export type Experience = {
  company: string;
  role: string;
  period: string;
  location: string;
  current?: boolean;
  /** Headline for the role, previously the sticky stage title. */
  title: string;
  body: string;
  /** Second line, where it carries facts `body` does not. */
  note?: string;
  /**
   * One outbound citation, singular by design where `Project` carries an
   * array.
   *
   * The bar is third-party evidence that names Vincent. A company homepage
   * clears nothing: the reader already knows what Boeing is, and a link on
   * every card turns the one row with real corroboration into a strip of
   * logos the eye stops reading. Exactly one role having something to click
   * is the signal. Keep it that way unless a second role earns it with a
   * public page that names him.
   */
  link?: { label: string; href: string };
  readout: Readout[];
};

/**
 * Reverse-chronological roles, in normal flow.
 *
 * `body` and `readout` came from the old sticky stages; `note` is the
 * one-liner the dossier used to carry separately. Keeping both was the fix for
 * a real duplication problem: the stage and the dossier row used to say the
 * same thing twice. Now each role appears once, and `note` is only present
 * where it adds facts the body does not (performance and the hardware list,
 * SDK ownership, VIP Access badges).
 */
export const experiences: Experience[] = [
  {
    company: "Northrop Grumman",
    role: "Embedded Software Engineer",
    period: "Nov 2026 — Present",
    location: "Chicago, IL",
    current: true,
    title: "Embedded software",
    body: "I write embedded C++ against a shared SDK that adapts software to FPGA-based hardware, and I debug down into the SDK itself. Channel data is gathered into buffers as it arrives, processed, and sent back out to the hardware.",
    note: "I make sure the software gets the most out of the hardware through caching, buffers, and contiguous data. I also configure signal generators (pulse, amplitude, frequency) and work with power supplies and board support packages (BSPs).",
    readout: [
      { label: "Hardware", value: "FPGA · PSU" },
      { label: "Shared SDK", value: "10+ repos" },
      { label: "Builds", value: "Podman" },
    ],
  },
  {
    company: "Boeing",
    role: "Software Engineer",
    period: "Aug 2024 — Oct 2026",
    location: "Berkeley, MO",
    title: "Real-time delivery",
    body: "Production C++ that moves real-time navigation streams into embedded flight displays. I tested the throughput and latency of radars and sensors. I researched ways to modernize the system.",
    note: "I owned the message protocol, the internal SDK, and release readiness for a shared framework that 60+ modules depend on.",
    readout: [
      { label: "Modules", value: "60+" },
      { label: "Streams", value: "6+" },
      { label: "Throughput", value: "1.5×" },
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
    title: "Solving medicine through code",
    body: "Biomedical research with Professor Mark Craven at UW–Madison. Extracted 2,893 papers out of AMELIE, Stanford's biomedical literature engine, before AI. Recursive traversal over the phenotype hierarchy to isolate Zellweger candidate genes.",
    link: { label: "UW–Madison write-up", href: urls.sropWriteup },
    readout: [
      { label: "Genes", value: "16,813" },
      { label: "Phenotypes", value: "169" },
      { label: "Candidates", value: "25" },
    ],
  },
];

/**
 * What I am as an engineer, and what I like doing. Each card names the few
 * tools that matter to its theme; `techStack` below is the curated list.
 *
 * Deliberately qualitative: the hard numbers live on the project and role
 * cards, once each.
 */
export type Capability = {
  code: string;
  title: string;
  body: string;
  tools: string[];
};

export const capabilities: Capability[] = [
  {
    code: "01",
    title: "Real-time systems",
    body: "Embedded and real-time work, where a late message can affect life-altering decisions. I spend most of my time a layer below the feature. The wire format, the SDK, the parts other teams shouldn't have to think about.",
    tools: ["C++20", "FPGA", "BSP", "TCP/UDP", "Linux"],
  },
  {
    code: "02",
    title: "Backend and services",
    body: "Everything I build is data-driven, and getting the data right is most of the work. I write the APIs that serve it, the pipelines that transform it, and the tests that verify it.",
    tools: ["REST", "GraphQL", "Kotlin", "Node.js", "PostgreSQL"],
  },
  {
    code: "03",
    title: "ML systems",
    body: "I build neural networks, train them on GPUs, and work with computer vision libraries like MediaPipe and Ultralytics. I'm fascinated by machines that mimic human perception, and making that work at scale excites me.",
    tools: ["PyTorch", "CUDA", "Flask", "Hugging Face"],
  },
  {
    code: "04",
    title: "Iteration until imperfection",
    body: "Nothing I build comes out perfect the first time, and waiting for perfect is how good work stalls. Chess taught me that early. You may not find the best move but you still have to play one good enough to win. I ship when the tests, sanitizers, and local development environments let me defend my work.",
    tools: ["CMake/CTest", "ASan/UBSan", "GitHub Actions", "Jenkins"],
  },
];

/**
 * A curated stack, not an inventory.
 *
 * This was 37 chips across four columns, which reads as keyword stuffing and
 * flattens everything to equal weight. It is now the ~18 that are load-bearing
 * for embedded / backend / ML roles; the résumé stays the exhaustive list, and
 * the capability cards and projects show these tools in context.
 *
 * Four groups, because the grid is four columns at `lg`: a fifth group would
 * wrap onto a row of its own. That is why Backend and Infrastructure share a
 * group now that Embedded has one.
 *
 * Dropped from the rendered set (still on the résumé): Java, C#, JavaScript,
 * TypeScript, HTTP/1.1, Thread pools, Backpressure, GraphQL, Node.js, MongoDB,
 * Protocol design, Jenkins, CMake/CTest, GCP, Cloudflare, Fly.io, Git, Catch2,
 * unit/integration testing, API & load testing, health & readiness checks.
 */
export const techStack = [
  {
    label: "Languages",
    items: ["C++20", "Python", "Kotlin", "SQL"],
  },
  {
    label: "Embedded",
    items: ["FPGA", "BSP", "Multithreading", "TCP/UDP sockets"],
  },
  {
    label: "Backend & infra",
    items: [
      "REST APIs",
      "PostgreSQL",
      "Podman",
      "Docker",
      "Linux",
      "CI/CD",
      "GitHub Actions",
    ],
  },
  {
    label: "ML & testing",
    items: ["PyTorch", "CUDA", "ASan/UBSan"],
  },
] as const;

export const profile = {
  lead: "I work on the parts of a system that aren't allowed to be wrong, where every detail matters. Most of what I build is embedded, real-time, or the infrastructure that keeps both honest.",
  offClock:
    "Away from work: chess, cooking, volleyball, and a questionable amount of time on Pokémon.",
  alsoBuilt:
    "Built Exploding Chickens with a few friends, a real-time multiplayer card game on async Node.js and MongoDB with 1600+ games played.",
  alsoBuiltHref: urls.chickensDemo,
} as const;

export const education = {
  school: "University of Illinois Urbana-Champaign",
  short: "UIUC",
  degree: "B.S. Computer Science & Chemistry",
  years: "2020 — 2024",
} as const;

// Helium Hydride Visualizer — built and verified, held back until Vincent
// wants to showcase it. Media lives in held-back/projects (heh-*, gitignored),
// outside public/ so a local build never uploads it. Move it back into
// public/projects when the card ships.
// Reviving it means either a stage in `stages` (a molecule shape) or a line
// alongside `profile.alsoBuilt`:
//   https://helium-hydride-visualizer.vercel.app
//   https://github.com/vincentdo1/helium-hydride-visualizer

export const contact = {
  availability:
    "Open to conversations about work across hardware, software, and ML.",
} as const;
