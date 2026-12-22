/**
 * The shapes the particle field morphs through, in document order. Out of
 * order, the field would run backwards while the page scrolls down.
 */
export const SHAPE_ORDER = [
  "scatter", // the intro
  "brain", // #chess-engine
  "globe", // #airport-routing
  "chip", // #northrop-grumman
  "rocket", // #boeing
  "handset", // #expedia-group
  "dna", // #uw-madison
  "knight", // #profile and #contact
] as const;

export type ShapeKey = (typeof SHAPE_ORDER)[number];
