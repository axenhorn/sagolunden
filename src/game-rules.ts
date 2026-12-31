// Sagolunden shared game rules: the single source of truth imported by
// both the client (PlayScreen) and the server (actions), so prices,
// bonus points, level definitions and star thresholds can never drift
// apart. Pure data and pure functions only — no server or browser APIs.

/** petals charged for the extra-moves rescue after a close loss */
export const EXTRA_MOVES_PRICE = 15;
/** extra moves granted by one rescue */
export const EXTRA_MOVES_COUNT = 3;
/** score awarded per leftover move in the end-of-level bonus countdown */
export const BONUS_POINTS_PER_MOVE = 300;
/** score per cleared crystal, before the cascade multiplier */
export const POINTS_PER_CRYSTAL = 60;
/** score per thorn bush damaged */
export const POINTS_PER_THORN = 120;
/** score per flower bed bloomed */
export const POINTS_PER_FLOWER = 80;
/** score per frost cell damaged */
export const POINTS_PER_FROST = 40;
/** score bonus when a special crystal is created */
export const SPECIAL_CREATION_POINTS = 200;
/** score bonus when the fairy key reaches the bottom row */
export const KEY_BONUS_POINTS = 500;

/**
 * Calibrated 1/2/3-star score thresholds for the levels whose
 * thresholds are referenced by name (tests and score-ceiling checks
 * reason about these two levels specifically). All other levels carry
 * their thresholds inline in LEVELS below; the values are level data
 * from bot simulation, not score awards.
 */
export const LEVEL_1_STAR_THRESHOLDS: [number, number, number] = [20300, 27000, 43100];
export const LEVEL_5_STAR_THRESHOLDS: [number, number, number] = [14200, 19000, 30300];

export type Goal =
  | { type: "collect"; color: number; count: number }
  | { type: "flowers" }
  | { type: "thorns" }
  | { type: "frost" }
  | { type: "key" };

export interface LevelDef {
  name: string;
  moves: number;
  colorCount: number;
  goals: Goal[];
  /** cells "row,col" with a flower bed under the crystal */
  flowers?: string[];
  /** cells with a thorn bush (no crystal, clear by matching next to it) */
  thorns?: string[];
  /** cells where the crystal is frozen in frost (2 matches to free) */
  frost?: string[];
  /** start cell for the fairy key — bring it to the bottom row */
  keyAt?: string;
  intro?: string; // one-sentence hint shown before the level
  /** score thresholds for 1/2/3 stars, calibrated by bot simulation */
  stars?: [number, number, number];
}

const ring = (r0: number, c0: number, r1: number, c1: number): string[] => {
  const cells: string[] = [];
  for (let c = c0; c <= c1; c++) cells.push(`${r0},${c}`, `${r1},${c}`);
  for (let r = r0 + 1; r < r1; r++) cells.push(`${r},${c0}`, `${r},${c1}`);
  return cells;
};
const block = (r0: number, c0: number, h: number, w: number): string[] => {
  const cells: string[] = [];
  for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) cells.push(`${r},${c}`);
  return cells;
};
const row = (r: number, c0 = 0, c1 = 7): string[] =>
  Array.from({ length: c1 - c0 + 1 }, (_, i) => `${r},${c0 + i}`);
const col = (c: number, r0 = 0, r1 = 7): string[] =>
  Array.from({ length: r1 - r0 + 1 }, (_, i) => `${r0 + i},${c}`);

// Difficulty tuned by bot simulation (heuristic casual player, 60+ runs per
// level): early levels are welcoming but use most of their moves, late
// levels are genuine challenges. See sim notes in the edit history.
export const LEVELS: LevelDef[] = [
  {
    name: "Första gläntan",
    stars: LEVEL_1_STAR_THRESHOLDS,
    moves: 12,
    colorCount: 4,
    goals: [{ type: "collect", color: 1, count: 30 }],
    intro: "Byt plats på två kristaller för att matcha tre rosenrosa!",
  },
  {
    name: "Daggdroppar",
    stars: [19300, 24000, 38400],
    moves: 13,
    colorCount: 4,
    goals: [
      { type: "collect", color: 0, count: 26 },
      { type: "collect", color: 2, count: 24 },
    ],
    intro: "Matcha fyra i rad så föds en Eldfluga som rensar en hel rad!",
  },
  {
    name: "Solstrimman",
    stars: [13600, 17700, 23400],
    moves: 15,
    colorCount: 5,
    goals: [{ type: "collect", color: 3, count: 26 }],
    intro: "Fem i rad skapar en Regnbågsfe — byt den mot en kristall så försvinner alla i den färgen!",
  },
  {
    name: "Blomsterbädden",
    stars: [10300, 14300, 22900],
    moves: 14,
    colorCount: 5,
    goals: [{ type: "flowers" }],
    flowers: block(5, 1, 2, 5),
    intro: "Matcha kristaller på de mörka blomster-rutorna så blommar de!",
  },
  {
    name: "Fjärilsstigen",
    stars: LEVEL_5_STAR_THRESHOLDS,
    moves: 18,
    colorCount: 5,
    goals: [
      { type: "collect", color: 4, count: 16 },
      { type: "flowers" },
    ],
    flowers: [...row(7, 1, 6)],
  },
  {
    name: "Törnbuskarna",
    stars: [8500, 10600, 15700],
    moves: 14,
    colorCount: 5,
    goals: [{ type: "thorns" }],
    thorns: [...block(3, 3, 2, 2), "2,3", "2,4", "5,3", "5,4", "2,2", "2,5", "5,2", "5,5"],
    intro: "Törnbuskar! Matcha bredvid dem så försvinner de.",
  },
  {
    name: "Bäckens sång",
    stars: [15400, 18800, 26900],
    moves: 17,
    colorCount: 5,
    goals: [
      { type: "collect", color: 0, count: 26 },
      { type: "thorns" },
    ],
    thorns: ["2,1", "2,6", "5,1", "5,6", "3,3", "4,4"],
  },
  {
    name: "Fenyckeln",
    stars: [9700, 13200, 21200],
    moves: 20,
    colorCount: 5,
    goals: [{ type: "key" }],
    keyAt: "0,3",
    intro: "Få ner fenyckeln till bottenraden genom att matcha under den!",
  },
  {
    name: "Svampcirkeln",
    stars: [11800, 14900, 20000],
    moves: 21,
    colorCount: 6,
    goals: [
      { type: "collect", color: 5, count: 16 },
      { type: "flowers" },
    ],
    flowers: ring(2, 2, 5, 5),
    intro: "Månvita kristaller har vaknat i lunden!",
  },
  {
    name: "Törnhäcken",
    stars: [9800, 11800, 16300],
    moves: 18,
    colorCount: 6,
    goals: [{ type: "thorns" }, { type: "collect", color: 1, count: 18 }],
    thorns: [...row(3, 2, 5), ...row(4, 2, 5)],
  },
  {
    name: "Frostad dagg",
    stars: [14300, 20400, 28600],
    moves: 20,
    colorCount: 5,
    goals: [{ type: "frost" }],
    frost: [...block(3, 3, 2, 2), "3,2"],
    intro: "Frostad dagg! Frusna kristaller behöver två matcher för att tina.",
  },
  {
    name: "Isblommor",
    stars: [18300, 21400, 25500],
    moves: 30,
    colorCount: 6,
    goals: [
      { type: "frost" },
      { type: "collect", color: 0, count: 10 },
    ],
    frost: ["2,2", "2,5", "4,3", "4,4", "6,2", "6,5"],
  },
  {
    name: "Nyckel i törn",
    stars: [12000, 15000, 24000],
    moves: 22,
    colorCount: 5,
    goals: [{ type: "key" }, { type: "thorns" }],
    keyAt: "0,4",
    thorns: ["5,2", "5,5", "6,3", "6,4"],
  },
  {
    name: "Regnbågsängen",
    stars: [12700, 14300, 19000],
    moves: 20,
    colorCount: 6,
    goals: [
      { type: "collect", color: 3, count: 20 },
      { type: "collect", color: 4, count: 20 },
    ],
  },
  {
    name: "Den frusna dammen",
    stars: [17700, 21900, 26800],
    moves: 32,
    colorCount: 6,
    goals: [{ type: "flowers" }, { type: "frost" }],
    flowers: block(6, 1, 2, 6),
    frost: [...row(4, 2, 5)],
  },
  {
    name: "Törnlabyrinten",
    stars: [10300, 12000, 15900],
    moves: 18,
    colorCount: 6,
    goals: [{ type: "thorns" }, { type: "collect", color: 2, count: 16 }],
    thorns: [...col(2, 2, 5), ...col(5, 2, 5), "3,3", "3,4", "2,3", "2,4", "5,3", "5,4"],
  },
  {
    name: "Månskensnyckeln",
    stars: [11000, 12200, 16200],
    moves: 32,
    colorCount: 6,
    goals: [{ type: "key" }, { type: "collect", color: 5, count: 8 }],
    keyAt: "0,3",
  },
  {
    name: "Blomsterhavet",
    stars: [20000, 24100, 31700],
    moves: 30,
    colorCount: 6,
    goals: [{ type: "flowers" }],
    flowers: [...block(4, 0, 2, 8), ...row(7)],
  },
  {
    name: "Mörkrets hjärta",
    stars: [14300, 16900, 23300],
    moves: 26,
    colorCount: 6,
    goals: [{ type: "thorns" }, { type: "frost" }],
    thorns: ring(2, 2, 5, 5),
    frost: block(3, 3, 2, 2),
  },
  {
    name: "Sagolundens gryning",
    stars: [18700, 22100, 27100],
    moves: 37,
    colorCount: 6,
    goals: [
      { type: "key" },
      { type: "flowers" },
      { type: "collect", color: 1, count: 12 },
    ],
    keyAt: "0,3",
    flowers: [...row(6, 1, 6), ...row(7, 1, 6)],
    thorns: ["4,1", "4,6"],
    intro: "Sista nivån! Väck hela lunden, väktare.",
  },
];

/** Score thresholds for 1/2/3 stars. Levels carry calibrated thresholds;
 *  the formula is only a fallback for levels without them. */
export function starThresholds(level: LevelDef): [number, number, number] {
  if (level.stars) return level.stars;
  // Fallback estimate only (no shipped level uses it — all carry
  // calibrated `stars`). The per-goal figures below are rough
  // expected-score estimates including the matches needed to reach
  // each goal, not score awards; the actual awards are the POINTS_*
  // constants at the top of this file.
  let base = 0;
  for (const goal of level.goals) {
    if (goal.type === "collect") base += goal.count * POINTS_PER_CRYSTAL;
    else if (goal.type === "flowers") base += (level.flowers?.length ?? 0) * 140;
    else if (goal.type === "thorns") base += (level.thorns?.length ?? 0) * 180;
    else if (goal.type === "frost") base += (level.frost?.length ?? 0) * 220;
    else if (goal.type === "key") base += 900;
  }
  base = Math.max(base, 600);
  return [base, Math.round(base * 1.9), Math.round(base * 2.9)];
}

export function starsForScore(level: LevelDef, score: number): number {
  const [s1, s2, s3] = starThresholds(level);
  if (score >= s3) return 3;
  if (score >= s2) return 2;
  if (score >= s1) return 1;
  return 1; // finishing the goal always earns at least one star
}

/** Petals for completing a level (1-based level number) with `stars`
 *  stars. The server computes this itself and returns the awarded
 *  amount; the client displays only that server-confirmed number. */
export function petalsForWin(level: number, stars: number): number {
  return 10 + stars * 5 + level;
}

/**
 * Hard ceiling for the score one attempt of a level can ever report.
 * Derived from the level definition, not a magic number: four times
 * the 3-star threshold (thresholds are calibrated by bot simulation,
 * so four times the best calibrated score leaves ample room for lucky
 * cascades) plus the full end-of-level bonus for every move the level
 * can ever grant (its moves plus one rescue) plus the fairy-key bonus.
 * Anything above this cannot come from real play. This is a first
 * barrier only — fully verifying a score would need the move log on
 * the server, which is a product decision, not built here.
 */
export function maxScoreForLevel(level: LevelDef): number {
  const [, , s3] = starThresholds(level);
  return s3 * 4 + (level.moves + EXTRA_MOVES_COUNT) * BONUS_POINTS_PER_MOVE + KEY_BONUS_POINTS;
}
