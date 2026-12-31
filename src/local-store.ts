// Sagolunden standalone store — localStorage-backed replacement for
// the Space server actions (server/src/actions.ts).
//
// Why no server: sagolunden.axenhorn.app runs on One.com's static/PHP
// hosting, which cannot run the Bun + SQLite server, and the game has
// no login, no multiplayer and no shared leaderboard — every player
// keeps their own progress in their own browser. The server's only
// jobs were persisting progress and validating scores/stars/petals;
// both are done here, in the browser, with the exact same rules from
// game-rules.ts (same star thresholds, same petal formula, same
// per-level score cap, same first-win-only petals, same once-per-
// attempt rescue). A player can edit their own localStorage, but
// there is nothing shared to cheat against — the same trade-off the
// original repo spec made (AGENTS.md: "Ingen server/backend").
//
// Storage key: "sagolunden_v01" (per the repo spec). All writes are
// read-modify-write in a single JS turn, so a double tap or a retry
// cannot double-award: completeLevel only credits petals on the
// first win of a level, and buyExtraMoves is idempotent per attempt id.

import {
  EXTRA_MOVES_COUNT,
  EXTRA_MOVES_PRICE,
  LEVELS,
  maxScoreForLevel,
  petalsForWin,
  starsForScore,
} from "./game-rules";

export const STORAGE_KEY = "sagolunden_v01";

const GARDEN_PRICES: Record<string, number> = {
  blomsterbadd: 20,
  rosengang: 35,
  svamphus: 60,
  damm: 80,
  nackrosor: 50,
  fe_luma: 100,
};

const DAILY_GIFT_PETALS = 15;
const MAX_LEVEL = LEVELS.length;

export interface LevelResult {
  level: number;
  stars: number;
  bestScore: number;
}

export interface RescueRecord {
  attemptId: string;
  level: number;
  movesGranted: number;
  petalsCharged: number;
  createdAt: number;
}

export interface PlayerState {
  petals: number;
  unlockedLevel: number;
  gardenItems: string[];
  soundOn: boolean;
  dailyGiftAvailable: boolean;
  results: LevelResult[];
}

interface StoredState {
  version: 1;
  petals: number;
  unlockedLevel: number;
  gardenItems: string[];
  soundOn: boolean;
  lastGiftDate: string | null;
  results: LevelResult[];
  rescues: RescueRecord[];
}

function defaultState(): StoredState {
  return {
    version: 1,
    petals: 0,
    unlockedLevel: 1,
    gardenItems: [],
    soundOn: true,
    lastGiftDate: null,
    results: [],
    rescues: [],
  };
}

function todayStockholm(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function load(): StoredState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return defaultState();
    const s = parsed as Partial<StoredState>;
    return {
      version: 1,
      petals: typeof s.petals === "number" ? s.petals : 0,
      unlockedLevel: typeof s.unlockedLevel === "number" ? s.unlockedLevel : 1,
      gardenItems: Array.isArray(s.gardenItems)
        ? s.gardenItems.filter((x): x is string => typeof x === "string")
        : [],
      soundOn: s.soundOn !== false,
      lastGiftDate: typeof s.lastGiftDate === "string" ? s.lastGiftDate : null,
      results: Array.isArray(s.results) ? (s.results as LevelResult[]) : [],
      rescues: Array.isArray(s.rescues) ? (s.rescues as RescueRecord[]) : [],
    };
  } catch {
    return defaultState();
  }
}

function save(state: StoredState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full/unavailable: the game keeps working for this
    // session, progress just isn't persisted.
  }
}

function toPublic(state: StoredState): PlayerState {
  return {
    petals: state.petals,
    unlockedLevel: state.unlockedLevel,
    gardenItems: [...state.gardenItems],
    soundOn: state.soundOn,
    dailyGiftAvailable: state.lastGiftDate !== todayStockholm(),
    results: [...state.results].sort((a, b) => a.level - b.level),
  };
}

export const localStore = {
  async getState(): Promise<PlayerState> {
    return toPublic(load());
  },

  async completeLevel(args: {
    level: number;
    score: number;
  }): Promise<{ state: PlayerState; petalsAwarded: number; stars: number }> {
    const levelDef = LEVELS[args.level - 1];
    if (!levelDef) throw new Error("Okänd nivå");
    if (!Number.isInteger(args.score) || args.score < 0) {
      throw new Error("Ogiltig poäng.");
    }
    // Same hard cap as the server: a score above what the level can
    // ever produce is rejected instead of banked.
    const maxScore = maxScoreForLevel(levelDef);
    if (args.score > maxScore) {
      throw new Error(
        `Poängen är högre än vad nivå ${args.level} kan ge (max ${maxScore}).`,
      );
    }
    const earnedStars = starsForScore(levelDef, args.score);
    const state = load();
    const existing = state.results.find((r) => r.level === args.level);
    const firstWin = existing === undefined;
    const petalsAwarded = firstWin ? petalsForWin(args.level, earnedStars) : 0;
    if (firstWin) {
      state.results.push({ level: args.level, stars: earnedStars, bestScore: args.score });
      state.petals += petalsAwarded;
    } else {
      existing.stars = Math.max(existing.stars, earnedStars);
      existing.bestScore = Math.max(existing.bestScore, args.score);
    }
    state.unlockedLevel = Math.min(
      MAX_LEVEL,
      Math.max(state.unlockedLevel, args.level + 1),
    );
    save(state);
    return { state: toPublic(state), petalsAwarded, stars: earnedStars };
  },

  async buyGardenItem(args: {
    itemId: string;
  }): Promise<{ ok: boolean; message: string; state: PlayerState }> {
    const state = load();
    const price = GARDEN_PRICES[args.itemId];
    if (price === undefined) {
      return { ok: false, message: "Den saken finns inte i trädgården.", state: toPublic(state) };
    }
    if (state.gardenItems.includes(args.itemId)) {
      return { ok: false, message: "Den finns redan i din trädgård.", state: toPublic(state) };
    }
    if (state.petals < price) {
      return {
        ok: false,
        message: `Du behöver ${price - state.petals} kronblad till. Klara fler nivåer!`,
        state: toPublic(state),
      };
    }
    state.petals -= price;
    state.gardenItems.push(args.itemId);
    save(state);
    return { ok: true, message: "Tillagd i trädgården!", state: toPublic(state) };
  },

  async buyExtraMoves(args: {
    attemptId: string;
    level: number;
  }): Promise<{
    ok: boolean;
    alreadyGranted: boolean;
    movesGranted: number;
    message: string;
    state: PlayerState;
  }> {
    const state = load();
    const prior = state.rescues.find((r) => r.attemptId === args.attemptId);
    if (prior) {
      if (prior.level !== args.level) {
        return {
          ok: false,
          alreadyGranted: false,
          movesGranted: 0,
          message: "Den här räddningen gäller en annan nivå.",
          state: toPublic(state),
        };
      }
      // Idempotent retry: grant again without charging.
      return {
        ok: true,
        alreadyGranted: true,
        movesGranted: prior.movesGranted,
        message: "Tre extra drag!",
        state: toPublic(state),
      };
    }
    if (state.petals < EXTRA_MOVES_PRICE) {
      return {
        ok: false,
        alreadyGranted: false,
        movesGranted: 0,
        message: `Du behöver ${EXTRA_MOVES_PRICE} kronblad – du har ${state.petals}.`,
        state: toPublic(state),
      };
    }
    state.petals -= EXTRA_MOVES_PRICE;
    state.rescues.push({
      attemptId: args.attemptId,
      level: args.level,
      movesGranted: EXTRA_MOVES_COUNT,
      petalsCharged: EXTRA_MOVES_PRICE,
      createdAt: Date.now(),
    });
    save(state);
    return {
      ok: true,
      alreadyGranted: false,
      movesGranted: EXTRA_MOVES_COUNT,
      message: "Tre extra drag!",
      state: toPublic(state),
    };
  },

  async getRescueAttempt(args: {
    attemptId: string;
  }): Promise<{ granted: boolean; movesGranted: number; level: number | null }> {
    const state = load();
    const row = state.rescues.find((r) => r.attemptId === args.attemptId);
    return {
      granted: row !== undefined,
      movesGranted: row?.movesGranted ?? 0,
      level: row?.level ?? null,
    };
  },

  async claimDailyGift(): Promise<{
    ok: boolean;
    petalsAwarded: number;
    state: PlayerState;
  }> {
    const state = load();
    const today = todayStockholm();
    if (state.lastGiftDate === today) {
      return { ok: false, petalsAwarded: 0, state: toPublic(state) };
    }
    state.petals += DAILY_GIFT_PETALS;
    state.lastGiftDate = today;
    save(state);
    return { ok: true, petalsAwarded: DAILY_GIFT_PETALS, state: toPublic(state) };
  },

  async setSound(args: { on: boolean }): Promise<{ ok: boolean }> {
    const state = load();
    state.soundOn = args.on;
    save(state);
    return { ok: true };
  },

  async resetProgress(): Promise<{ state: PlayerState }> {
    const state = load();
    state.petals = 0;
    state.unlockedLevel = 1;
    state.gardenItems = [];
    state.results = [];
    state.rescues = [];
    state.lastGiftDate = null;
    save(state);
    return { state: toPublic(state) };
  },
};
