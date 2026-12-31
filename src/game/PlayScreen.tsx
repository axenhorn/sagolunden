import { useEffect, useReducer, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import {
  BONUS_POINTS_PER_MOVE,
  EXTRA_MOVES_PRICE,
  KEY_BONUS_POINTS,
  POINTS_PER_CRYSTAL,
  POINTS_PER_FLOWER,
  POINTS_PER_FROST,
  POINTS_PER_THORN,
  SPECIAL_CREATION_POINTS,
  starThresholds,
  starsForScore,
} from "../game-rules";
import { COLORS, COMBO_WORDS, LEVELS, type LevelDef } from "./data";
import {
  applyGravity,
  cellKey,
  computeClear,
  createBoard,
  findMatches,
  findMove,
  goalsMet,
  gridOf,
  parseKey,
  planSpecial,
  shuffleBoard,
  type BoardSetup,
  type Move,
  type ObstacleMap,
  type Tile,
} from "./engine";
import { CrystalArt, FlowerBedArt, FrostArt, PetalIcon, StarIcon, ThornArt } from "./TileArt";
import { buzz, sfx } from "./sound";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

interface Particle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
}
interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  big?: boolean;
}

interface GameState {
  tiles: Tile[];
  obstacles: ObstacleMap;
  flowers: Set<string>;
  bloomed: Set<string>;
  movesLeft: number;
  movesMade: number;
  score: number;
  collected: number[];
  keyCollected: boolean;
  selected: string | null;
  busy: boolean;
  phase: "intro" | "playing" | "bonus" | "won" | "lost";
  hint: Move | null;
  message: string | null;
  combo: { id: number; text: string } | null;
  shake: boolean;
  petalsAwarded: number;
  /** bonus moves still to tick down in the end-of-level sequence */
  bonusMovesLeft: number;
  /** increments per bonus tick, keys the floating "+N poäng" per tick */
  bonusTick: number;
  /** completeLevel has been sent for this win (never award petals twice) */
  winFinalized: boolean;
  /** the server confirmed the win, so the awarded petals can display;
   *  never set when saving fails */
  winSaved: boolean;
  /** saving the win could not be confirmed: the server may or may not
   *  have saved it (e.g. the response was lost after saving), so the
   *  modal must say exactly that instead of claiming either outcome */
  winSaveFailed: boolean;
  /** the extra-moves rescue has been used in this attempt */
  rescueUsed: boolean;
  /** unique id for this attempt, created when the attempt starts; the
   *  server keys the once-per-attempt rescue on it */
  attemptId: string;
  /** goal units at the attempt's start, for the relative "so close" limit */
  startGoalUnits: number;
}

interface GoalProgress {
  collected: number[];
  flowersLeft: number;
  thornsLeft: number;
  frostLeft: number;
  keyCollected: boolean;
}

/**
 * Goal units still missing: remaining count per collect goal, plus flowers,
 * thorns and frost left for those goals. An uncollected fairy key counts
 * as 2. Used to decide whether a loss was close enough for a rescue offer.
 */
function remainingGoalUnits(level: LevelDef, progress: GoalProgress): number {
  let units = 0;
  for (const goal of level.goals) {
    switch (goal.type) {
      case "collect":
        units += Math.max(0, goal.count - (progress.collected[goal.color] ?? 0));
        break;
      case "flowers":
        units += progress.flowersLeft;
        break;
      case "thorns":
        units += progress.thornsLeft;
        break;
      case "frost":
        units += progress.frostLeft;
        break;
      case "key":
        if (!progress.keyCollected) units += 2;
        break;
    }
  }
  return units;
}

/** Goal units at the start of an attempt, saved then so the rescue's
 *  "so close" limit can be relative to the level's total goal size. */
function startGoalUnits(level: LevelDef, setup: ReturnType<typeof createBoard>): number {
  return remainingGoalUnits(level, {
    collected: [0, 0, 0, 0, 0, 0],
    flowersLeft: setup.flowers.size,
    thornsLeft: [...setup.obstacles.values()].filter((o) => o.type === "thorn").length,
    frostLeft: [...setup.obstacles.values()].filter((o) => o.type === "frost").length,
    keyCollected: false,
  });
}

function freshGameState(
  level: LevelDef,
  setup: BoardSetup,
  phase: GameState["phase"],
  attemptId: string,
): GameState {
  return {
    tiles: setup.tiles,
    obstacles: setup.obstacles,
    flowers: setup.flowers,
    bloomed: new Set(),
    movesLeft: level.moves,
    movesMade: 0,
    score: 0,
    collected: [0, 0, 0, 0, 0, 0],
    keyCollected: false,
    selected: null,
    busy: false,
    phase,
    hint: null,
    message: null,
    combo: null,
    shake: false,
    petalsAwarded: 0,
    bonusMovesLeft: 0,
    bonusTick: 0,
    winFinalized: false,
    winSaved: false,
    winSaveFailed: false,
    rescueUsed: false,
    attemptId,
    startGoalUnits: startGoalUnits(level, setup),
  };
}

function newAttemptId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/**
 * The current attempt id is kept in localStorage per level, so a page
 * reload resumes the same attempt (and its rescue lock, which the server
 * tracks per attempt) instead of silently starting a fresh one. Explicit
 * restarts and exits replace/clear it; a reload runs neither.
 */
const attemptStorageKey = (levelIdx: number) => `sagolunden-attempt-${levelIdx + 1}`;

function readStoredAttemptId(levelIdx: number): string | null {
  try {
    return window.localStorage.getItem(attemptStorageKey(levelIdx));
  } catch {
    return null;
  }
}

function storeAttemptId(levelIdx: number, attemptId: string) {
  try {
    window.localStorage.setItem(attemptStorageKey(levelIdx), attemptId);
  } catch {
    // storage unavailable: the attempt id still works for this session
  }
}

function clearStoredAttemptId(levelIdx: number) {
  try {
    window.localStorage.removeItem(attemptStorageKey(levelIdx));
  } catch {
    // nothing to clear
  }
}

const SPECIAL_INFO: Record<string, string> = {
  lineH: "Eldfluga! Den rensar en hel rad — tryck på den två gånger för att släppa lös den.",
  lineV: "Eldfluga! Den rensar en hel kolumn — tryck på den två gånger för att släppa lös den.",
  bomb: "Blomsterbomb! Den spränger 3×3 två gånger. Tryck två gånger för att detonera.",
  rainbow: "Regnbågsfe! Byt den mot en kristall så försvinner alla i den färgen.",
};

export function PlayScreen({
  levelIdx,
  petals,
  onExit,
  onNext,
  onGarden,
}: {
  levelIdx: number;
  /** player's saved petal balance, for the extra-moves rescue offer */
  petals: number;
  onExit: () => void;
  onNext: () => void;
  onGarden: () => void;
}) {
  const level = LEVELS[levelIdx] as LevelDef;
  const queryClient = useQueryClient();
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [floats, setFloats] = useState<FloatText[]>([]);
  const particleId = useRef(0);
  const lastActionAt = useRef(Date.now());
  const seenSpecials = useRef<Set<string>>(new Set());
  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ cell: string; x: number; y: number; swapped: boolean } | null>(null);
  const bonusSkipRef = useRef(false);
  /** false after unmount, so async loops (bonus countdown, rescue
   *  shuffle) stop instead of mutating a screen that is gone */
  const mountedRef = useRef(true);
  /** bumped on restart, so loops from the previous attempt stop */
  const generationRef = useRef(0);
  /** the attempt id came from storage (page reload mid-attempt), so the
   *  server must be asked whether its rescue was already bought */
  const attemptReusedRef = useRef(false);
  const [rescuePending, setRescuePending] = useState(false);
  const [rescueError, setRescueError] = useState<string | null>(null);

  /** createBoard threw during the first render: show a retry overlay
   *  over a placeholder board instead of crashing the screen */
  const initialBoardFailedRef = useRef(false);
  const boardErrorRetryRef = useRef<(() => void) | null>(null);

  const gs = useRef<GameState | null>(null);
  if (gs.current === null) {
    const storedAttemptId = readStoredAttemptId(levelIdx);
    attemptReusedRef.current = storedAttemptId !== null;
    const attemptId = storedAttemptId ?? newAttemptId();
    if (!storedAttemptId) storeAttemptId(levelIdx, attemptId);
    try {
      gs.current = freshGameState(level, createBoard(level), "intro", attemptId);
    } catch {
      initialBoardFailedRef.current = true;
      gs.current = freshGameState(
        level,
        { tiles: [], obstacles: new Map(), flowers: new Set() },
        "playing",
        attemptId,
      );
    }
  }
  const [boardError, setBoardError] = useState<{ message: string; retryLabel: string } | null>(
    () =>
      initialBoardFailedRef.current
        ? {
            message: "Skogen kunde inte skapa brädet för den här nivån.",
            retryLabel: "Försök igen",
          }
        : null,
  );
  const g = gs.current;

  /** Show a board-failure overlay (createBoard/shuffleBoard threw)
   *  with a retry, instead of crashing or leaving a dead board. */
  function showBoardError(message: string, retryLabel: string, retry: () => void) {
    boardErrorRetryRef.current = retry;
    setBoardError({ message, retryLabel });
  }

  function retryInitialBoard() {
    try {
      gs.current = freshGameState(level, createBoard(level), "intro", g.attemptId);
      initialBoardFailedRef.current = false;
      setBoardError(null);
      force();
    } catch {
      showBoardError(
        "Skogen kunde inte skapa brädet för den här nivån.",
        "Försök igen",
        retryInitialBoard,
      );
    }
  }

  /** Shuffle a dead board back to life. Returns false (instead of
   *  throwing) when shuffleBoard cannot produce a playable board. */
  function tryShuffleDeadBoard(): boolean {
    try {
      for (let attempt = 0; attempt < 5 && !findMove(g.tiles, g.obstacles); attempt++) {
        g.tiles = shuffleBoard(g.tiles, g.obstacles, level.colorCount);
      }
      return findMove(g.tiles, g.obstacles) !== null;
    } catch {
      return false;
    }
  }

  async function reshuffleWithAnimation() {
    if (!tryShuffleDeadBoard()) {
      g.busy = false;
      force();
      showBoardError(
        "Skogen kunde inte blanda fram ett spelbart bräde.",
        "Blanda igen",
        () => void reshuffleWithAnimation(),
      );
      return;
    }
    g.tiles = g.tiles.map((t) => ({ ...t, born: true }));
    force();
    await sleep(380);
    if (!mountedRef.current) return;
    g.tiles = g.tiles.map((t) => ({ ...t, born: false }));
    g.busy = false;
    force();
  }

  const thornsLeft = [...g.obstacles.values()].filter((o) => o.type === "thorn").length;
  const frostLeft = [...g.obstacles.values()].filter((o) => o.type === "frost").length;
  const progress = {
    collected: g.collected,
    flowersLeft: g.flowers.size,
    thornsLeft,
    frostLeft,
    keyCollected: g.keyCollected,
  };

  // Idle hint: pulse a possible move. Level 1 hints immediately.
  useEffect(() => {
    const timer = setInterval(() => {
      const state = gs.current;
      if (!state || state.phase !== "playing" || state.busy) return;
      const idleMs = Date.now() - lastActionAt.current;
      const threshold = levelIdx === 0 && state.movesMade === 0 ? 600 : 7000;
      if (idleMs > threshold && !state.hint) {
        state.hint = findMove(state.tiles, state.obstacles);
        force();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [levelIdx]);

  // Track mounting so async loops abort on unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // After a reload mid-attempt, sync the rescue lock from the server:
  // if this attempt's rescue was already bought, it stays used.
  useEffect(() => {
    if (!attemptReusedRef.current) return;
    const attemptId = gs.current?.attemptId;
    if (!attemptId) return;
    let cancelled = false;
    api
      .getRescueAttempt({ attemptId })
      .then((result) => {
        if (cancelled || !result.granted) return;
        const state = gs.current;
        if (state && state.attemptId === attemptId && !state.rescueUsed) {
          state.rescueUsed = true;
          force();
        }
      })
      .catch(() => {
        // Offline: the purchase itself is still idempotent server-side,
        // so a repeated buy can never charge twice.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showMessage(text: string, ms = 3400) {
    g.message = text;
    force();
    window.setTimeout(() => {
      if (gs.current && gs.current.message === text) {
        gs.current.message = null;
        force();
      }
    }, ms);
  }

  function spawnParticles(cells: { r: number; c: number; color: number }[]) {
    const fresh: Particle[] = [];
    for (const cell of cells.slice(0, 26)) {
      const def = COLORS[cell.color];
      for (let i = 0; i < 5; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 26 + Math.random() * 46;
        fresh.push({
          id: particleId.current++,
          x: (cell.c + 0.5) * 12.5,
          y: (cell.r + 0.5) * 12.5,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 14,
          color: def ? def.light : "#fde68a",
          size: 5 + Math.random() * 6,
        });
      }
    }
    setParticles((prev) => [...prev.slice(-140), ...fresh]);
    const ids = new Set(fresh.map((p) => p.id));
    window.setTimeout(() => setParticles((prev) => prev.filter((p) => !ids.has(p.id))), 700);
  }

  function spawnFloat(x: number, y: number, text: string, big = false) {
    const id = particleId.current++;
    setFloats((prev) => [...prev.slice(-6), { id, x, y, text, big }]);
    window.setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 950);
  }

  async function settleTiles() {
    // Render new tiles at their spawn offset, then let CSS transition drop them.
    force();
    await nextFrame();
    g.tiles = g.tiles.map((t) => (t.fromRow !== undefined ? { ...t, fromRow: undefined } : t));
    force();
    await sleep(330);
    g.tiles = g.tiles.map((t) => (t.born ? { ...t, born: false } : t));
  }

  /**
   * Resolve cascades until the board is quiet. `seed` forces an initial
   * blast (special activation / combo) even without a match.
   */
  async function resolveBoard(preferredCells: string[], seed?: Set<string>) {
    let cascade = 0;
    let pendingSeed = seed;
    let pendingBombs: { r: number; c: number }[] = [];

    for (let guard = 0; guard < 30; guard++) {
      const groups = findMatches(g.tiles);
      const matchedCells = new Set(groups.flatMap((gr) => gr.cells));
      const bombCells = new Set<string>();
      for (const b of pendingBombs) {
        for (let r = b.r - 1; r <= b.r + 1; r++)
          for (let c = b.c - 1; c <= b.c + 1; c++)
            if (r >= 0 && r < 8 && c >= 0 && c < 8) bombCells.add(cellKey(r, c));
      }
      if (groups.length === 0 && !pendingSeed && bombCells.size === 0) break;
      cascade++;

      const plan = groups.length > 0 ? planSpecial(groups, g.tiles, g.obstacles, preferredCells) : null;
      const seedCells = new Set<string>([...matchedCells, ...bombCells, ...(pendingSeed ?? [])]);
      pendingSeed = undefined;
      const res = computeClear(g.tiles, g.obstacles, g.flowers, seedCells, matchedCells, plan?.cell ?? null);
      pendingBombs = res.pendingBombs;

      // Score & goal progress
      const multiplier = cascade;
      let points = res.clearCells.length * POINTS_PER_CRYSTAL * multiplier;
      points += res.damagedThorns.length * POINTS_PER_THORN;
      points += res.bloomedFlowers.length * POINTS_PER_FLOWER;
      points += res.damagedFrost.length * POINTS_PER_FROST;
      if (plan) points += SPECIAL_CREATION_POINTS;
      g.score += points;
      for (let i = 0; i < 6; i++) {
        g.collected[i] = (g.collected[i] ?? 0) + (res.collected[i] ?? 0);
      }
      for (const k of res.bloomedFlowers) {
        g.flowers.delete(k);
        g.bloomed.add(k);
      }

      // Juice
      g.tiles = g.tiles.map((t) => (res.clearIds.has(t.id) ? { ...t, clearing: true } : t));
      spawnParticles(res.clearCells);
      if (res.clearCells.length > 0) {
        const cx = res.clearCells.reduce((s, c) => s + c.c, 0) / res.clearCells.length;
        const cy = res.clearCells.reduce((s, c) => s + c.r, 0) / res.clearCells.length;
        spawnFloat((cx + 0.5) * 12.5, (cy + 0.5) * 12.5, `+${points}`, cascade >= 2);
      }
      if (cascade >= 2 || res.clearCells.length >= 7) {
        const word = COMBO_WORDS[Math.min(cascade - 1 + (res.clearCells.length >= 9 ? 2 : 0), COMBO_WORDS.length - 1)];
        g.combo = { id: Date.now(), text: cascade >= 2 ? `${word} x${cascade}` : (word ?? "Bra!") };
        window.setTimeout(() => {
          if (gs.current) {
            gs.current.combo = null;
            force();
          }
        }, 900);
      }
      if (res.triggeredSpecials.includes("rainbow")) sfx.rainbow();
      else if (res.triggeredSpecials.length > 0) sfx.blast();
      else sfx.match(cascade, res.clearCells.length);
      if (res.damagedThorns.length > 0) sfx.thorn();
      if (res.damagedFrost.length > 0) sfx.frost();
      if (res.triggeredSpecials.includes("bomb")) {
        g.shake = true;
        buzz(35);
        window.setTimeout(() => {
          if (gs.current) {
            gs.current.shake = false;
            force();
          }
        }, 320);
      } else {
        buzz(12);
      }
      force();
      await sleep(295);

      // Apply the clear
      g.tiles = g.tiles.filter((t) => !res.clearIds.has(t.id));
      for (const k of res.damagedThorns) g.obstacles.delete(k);
      for (const k of res.damagedFrost) {
        const obstacle = g.obstacles.get(k);
        if (!obstacle) continue;
        if (obstacle.hp <= 1) g.obstacles.delete(k);
        else g.obstacles.set(k, { type: "frost", hp: obstacle.hp - 1 });
      }
      if (plan) {
        g.tiles = g.tiles.map((t) =>
          cellKey(t.row, t.col) === plan.cell
            ? { ...t, special: plan.special, color: plan.color, born: true }
            : t,
        );
        sfx.specialBorn();
        const info = SPECIAL_INFO[plan.special];
        if (info && !seenSpecials.current.has(plan.special)) {
          seenSpecials.current.add(plan.special);
          showMessage(info, 4200);
        }
      }
      g.tiles = applyGravity(g.tiles, g.obstacles, level.colorCount);
      await settleTiles();

      // Fairy key reached the bottom?
      const keyTile = g.tiles.find((t) => t.special === "key" && t.row === 7);
      if (keyTile && !g.keyCollected) {
        g.keyCollected = true;
        g.score += KEY_BONUS_POINTS;
        sfx.key();
        buzz([20, 40, 20]);
        spawnFloat((keyTile.col + 0.5) * 12.5, 92, `Fenyckeln är hemma! +${KEY_BONUS_POINTS}`, true);
        g.tiles = g.tiles.map((t) => (t.id === keyTile.id ? { ...t, clearing: true } : t));
        spawnParticles([{ r: 7, c: keyTile.col, color: 3 }]);
        force();
        await sleep(320);
        g.tiles = g.tiles.filter((t) => t.id !== keyTile.id);
        g.tiles = applyGravity(g.tiles, g.obstacles, level.colorCount);
        await settleTiles();
      }
      preferredCells = [];
    }
  }

  async function afterTurn() {
    // The screen is gone (or the attempt restarted): nothing here may
    // start a win sequence for an aborted round.
    if (!mountedRef.current) return;
    if (goalsMet(level, progressNow())) {
      await winLevel();
      return;
    }
    if (g.movesLeft <= 0) {
      g.phase = "lost";
      sfx.lose();
      buzz([60, 60, 60]);
      force();
      return;
    }
    if (!findMove(g.tiles, g.obstacles)) {
      showMessage("Skogen blandar om…", 1800);
      sfx.shuffle();
      await sleep(650);
      if (!mountedRef.current) return;
      // shuffleBoard guarantees a valid move or throws; a throw must
      // not escape as an unhandled rejection leaving a dead board —
      // offer a retry (or the map) in an overlay instead.
      await reshuffleWithAnimation();
    }
  }

  function progressNow() {
    return {
      collected: g.collected,
      flowersLeft: g.flowers.size,
      thornsLeft: [...g.obstacles.values()].filter((o) => o.type === "thorn").length,
      frostLeft: [...g.obstacles.values()].filter((o) => o.type === "frost").length,
      keyCollected: g.keyCollected,
    };
  }

  /**
   * End-of-level sequence: leftover moves tick down one at a time on the
   * reward screen, each worth BONUS_POINTS_PER_MOVE points, with the score
   * counting up and stars filling as thresholds are passed. Only when the
   * countdown is done (or skipped) is the win saved via completeLevel.
   */
  async function winLevel() {
    if (g.phase === "bonus" || g.phase === "won") return;
    if (!mountedRef.current) return;
    const generation = generationRef.current;
    bonusSkipRef.current = false;
    g.bonusMovesLeft = Math.max(0, g.movesLeft);
    g.bonusTick = 0;
    g.phase = "bonus";
    g.busy = false;
    g.selected = null;
    g.hint = null;
    buzz([30, 50, 30]);
    force();
    // The reward screen (with its "Hoppa över" button) is already shown,
    // so skipping works during this first pause too. After every sleep
    // the loop re-checks skip/unmount/restart before touching the score,
    // so a skip can never double-count or drive bonusMovesLeft negative.
    const aborted = () =>
      !mountedRef.current || generationRef.current !== generation || bonusSkipRef.current;
    await sleep(650);
    if (aborted()) return;
    // Adaptive tick: the whole countdown stays short however many bonus
    // moves are left — about 4.5 s for a typical bonus, never more than
    // 6 s in total. Few moves tick slower (up to 450 ms), many moves
    // tick faster (down to 100 ms when the 6 s cap binds).
    const totalBonusMoves = g.bonusMovesLeft;
    const tickMs =
      totalBonusMoves > 0
        ? Math.min(
            Math.max(120, Math.min(450, 4500 / totalBonusMoves)),
            6000 / totalBonusMoves,
          )
        : 450;
    let tickIndex = 0;
    while (g.bonusMovesLeft > 0) {
      g.bonusMovesLeft--;
      g.movesLeft = g.bonusMovesLeft;
      g.score += BONUS_POINTS_PER_MOVE;
      g.bonusTick++;
      sfx.bonusTick(tickIndex);
      // No vibration per tick — WinModal buzzes when a star fills in.
      force();
      tickIndex++;
      await sleep(tickMs);
      if (aborted()) return;
    }
    // One last abort check: the round may have been abandoned after
    // the final tick, and an aborted round must never be saved.
    if (aborted()) return;
    await finishWin(generation);
  }

  /** "Hoppa över": apply the remaining bonus at once and finish the win. */
  function skipBonus() {
    if (g.phase !== "bonus" || g.winFinalized) return;
    bonusSkipRef.current = true;
    if (g.bonusMovesLeft > 0) {
      g.score += g.bonusMovesLeft * BONUS_POINTS_PER_MOVE;
      g.bonusMovesLeft = 0;
      g.movesLeft = 0;
      force();
    }
    void finishWin(generationRef.current);
  }

  /**
   * Save the win exactly once, after the bonus countdown. Only the level
   * and score are sent — the server computes stars and petals itself.
   * winFinalized guards against double awards when the countdown loop
   * and the skip button race to finish. A win is never saved for a
   * round that was aborted (unmount or restart): no score is sent to
   * the server for an aborted round.
   */
  async function finishWin(generation: number) {
    if (g.winFinalized) return;
    if (!mountedRef.current || generation !== generationRef.current) return;
    g.winFinalized = true;
    // The attempt is over; the next play of this level is a new attempt.
    clearStoredAttemptId(levelIdx);
    g.phase = "won";
    sfx.win();
    buzz([30, 50, 30, 50, 60]);
    spawnParticles(
      Array.from({ length: 14 }, () => ({
        r: Math.floor(Math.random() * 8),
        c: Math.floor(Math.random() * 8),
        color: Math.floor(Math.random() * 6),
      })),
    );
    force();
    await saveWin();
  }

  /**
   * Send the win to the server. Petals are shown only from the server's
   * reply. If the call fails, the outcome is unknown — the server may
   * already have saved the win and only the response was lost — so
   * winSaved stays false, no petals are shown as credited, the modal
   * says the save could not be confirmed (never that it did not
   * happen), and the saved state is refetched so the map, petal
   * balance and stars reflect whatever the server actually has.
   * Retrying is safe: completeLevel awards petals once per level
   * server-side, so a retry can never double-award.
   */
  async function saveWin() {
    try {
      const result = await api.completeLevel({
        level: levelIdx + 1,
        score: g.score,
      });
      g.petalsAwarded = result.petalsAwarded;
      g.winSaved = true;
      g.winSaveFailed = false;
      queryClient.setQueryData(["state"], result.state);
      if (mountedRef.current) force();
    } catch {
      g.petalsAwarded = 0;
      g.winSaved = false;
      g.winSaveFailed = true;
      // The win may already be saved server-side; refetch the state
      // so the rest of the UI shows the truth either way.
      void queryClient.invalidateQueries({ queryKey: ["state"] });
      if (mountedRef.current) force();
    }
  }

  /** Retry a failed win save from the win modal. */
  function retrySaveWin() {
    if (!g.winSaveFailed || g.phase !== "won") return;
    g.winSaveFailed = false;
    force();
    void saveWin();
  }

  /**
   * Rescue after a close loss: buy three extra moves for petals (deducted
   * server-side) and return to the board. Once per attempt.
   */
  async function buyRescue() {
    if (rescuePending || g.rescueUsed || g.phase !== "lost") return;
    const generation = generationRef.current;
    setRescuePending(true);
    setRescueError(null);
    try {
      // The attempt id makes the purchase idempotent server-side: if the
      // network drops after the petals were charged, retrying with the
      // same id returns the already-granted rescue without charging
      // again, and the moves are applied here exactly once.
      const result = await api.buyExtraMoves({
        attemptId: g.attemptId,
        level: levelIdx + 1,
      });
      queryClient.setQueryData(["state"], result.state);
      if (!result.ok) {
        setRescueError(result.message);
        return;
      }
      if (!mountedRef.current || generationRef.current !== generation) return;
      g.rescueUsed = true;
      // The server is the source of truth for how many moves this
      // rescue grants. On alreadyGranted (a retry after a lost
      // response) the moves are set, not added: adding them again
      // would grant the same rescue twice. There is no fallback
      // count — a reply without moves grants no moves.
      if (result.alreadyGranted) {
        g.movesLeft = Math.max(g.movesLeft, result.movesGranted);
      } else {
        g.movesLeft += result.movesGranted;
      }
      g.phase = "playing";
      g.selected = null;
      g.hint = null;
      lastActionAt.current = Date.now();
      sfx.buy();
      buzz([20, 40, 20]);
      // The board may have died on the losing move; shuffle so the
      // rescued moves are actually playable. Input stays blocked
      // (busy) for the whole 900 ms shuffle, and the shuffle repeats
      // until the board has at least one valid move.
      if (!findMove(g.tiles, g.obstacles)) {
        g.busy = true;
        showMessage("Tre extra drag! Skogen blandar om…", 4200);
        force();
        await sleep(900);
        if (!mountedRef.current || generationRef.current !== generation) return;
        sfx.shuffle();
        // The purchase has already succeeded at this point, so a
        // shuffle failure must not fall into the purchase error
        // handler below (it would claim the purchase failed and
        // leave busy=true locking the board). Offer a reshuffle
        // retry in an overlay instead; the extra moves are kept.
        if (!tryShuffleDeadBoard()) {
          g.busy = false;
          force();
          showBoardError(
            "Dina extra drag är dina, men skogen kunde inte blanda fram ett spelbart bräde.",
            "Blanda igen",
            () => void reshuffleWithAnimation(),
          );
          return;
        }
        g.tiles = g.tiles.map((t) => ({ ...t, born: true }));
        force();
        await sleep(380);
        if (!mountedRef.current || generationRef.current !== generation) return;
        g.tiles = g.tiles.map((t) => ({ ...t, born: false }));
        g.busy = false;
        force();
      } else {
        g.busy = false;
        showMessage("Tre extra drag! Skogen ger dig en andra chans!", 4200);
        force();
      }
    } catch {
      setRescueError("Köpet gick inte igenom. Försök igen!");
    } finally {
      if (mountedRef.current) setRescuePending(false);
    }
  }

  function tileAt(cell: string): Tile | undefined {
    const [r, c] = parseKey(cell);
    return gridOf(g.tiles)[r]?.[c] ?? undefined;
  }

  function swapTiles(aCell: string, bCell: string) {
    const [ar, ac] = parseKey(aCell);
    const [br, bc] = parseKey(bCell);
    g.tiles = g.tiles.map((t) => {
      if (t.row === ar && t.col === ac) return { ...t, row: br, col: bc };
      if (t.row === br && t.col === bc) return { ...t, row: ar, col: ac };
      return t;
    });
  }

  async function trySwap(aCell: string, bCell: string) {
    if (g.busy || g.phase !== "playing") return;
    const a = tileAt(aCell);
    const b = tileAt(bCell);
    if (!a || !b) return;
    g.busy = true;
    g.selected = null;
    g.hint = null;
    lastActionAt.current = Date.now();
    sfx.swap();
    swapTiles(aCell, bCell);
    force();
    await sleep(195);

    const aNow = tileAt(bCell);
    const bNow = tileAt(aCell);
    if (!aNow || !bNow) {
      g.busy = false;
      return;
    }

    // Rainbow fairy swap: clears every crystal of the other colour.
    if (aNow.special === "rainbow" || bNow.special === "rainbow") {
      const rainbow = aNow.special === "rainbow" ? aNow : bNow;
      const other = rainbow.id === aNow.id ? bNow : aNow;
      g.movesLeft--;
      g.movesMade++;
      const seed = new Set<string>([cellKey(rainbow.row, rainbow.col)]);
      if (other.special === "rainbow") {
        for (const t of g.tiles) seed.add(cellKey(t.row, t.col));
        showMessage("Dubbel regnbågsmagi!", 2200);
      } else if (other.color >= 0) {
        for (const t of g.tiles) if (t.color === other.color) seed.add(cellKey(t.row, t.col));
      }
      sfx.rainbow();
      await resolveBoard([], seed);
      g.busy = false;
      force();
      await afterTurn();
      return;
    }

    // Two specials together: mega effect.
    const isSpecial = (t: Tile) => t.special === "lineH" || t.special === "lineV" || t.special === "bomb";
    if (isSpecial(aNow) && isSpecial(bNow)) {
      g.movesLeft--;
      g.movesMade++;
      const seed = new Set<string>();
      const addRow = (r: number) => {
        for (let c = 0; c < 8; c++) seed.add(cellKey(r, c));
      };
      const addCol = (c: number) => {
        for (let r = 0; r < 8; r++) seed.add(cellKey(r, c));
      };
      const addBox = (r: number, c: number, rad: number) => {
        for (let rr = r - rad; rr <= r + rad; rr++)
          for (let cc = c - rad; cc <= c + rad; cc++)
            if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) seed.add(cellKey(rr, cc));
      };
      const bombs = [aNow, bNow].filter((t) => t.special === "bomb").length;
      if (bombs === 2) {
        addBox(bNow.row, bNow.col, 2);
        showMessage("Mega-blomsterbomb!", 2200);
      } else if (bombs === 1) {
        for (let d = -1; d <= 1; d++) {
          addRow(Math.min(7, Math.max(0, bNow.row + d)));
          addCol(Math.min(7, Math.max(0, bNow.col + d)));
        }
        showMessage("Eldfluga + blomsterbomb!", 2200);
      } else {
        addRow(bNow.row);
        addCol(bNow.col);
        showMessage("Eldflugekors!", 2200);
      }
      seed.add(cellKey(aNow.row, aNow.col));
      seed.add(cellKey(bNow.row, bNow.col));
      sfx.blast();
      await resolveBoard([], seed);
      g.busy = false;
      force();
      await afterTurn();
      return;
    }

    // Key swaps always count (it can't match, but moving it costs a move).
    if (aNow.special === "key" || bNow.special === "key") {
      if (findMatches(g.tiles).length > 0) {
        g.movesLeft--;
        g.movesMade++;
        await resolveBoard([aCell, bCell]);
      } else {
        g.movesLeft--;
        g.movesMade++;
        g.tiles = applyGravity(g.tiles, g.obstacles, level.colorCount);
        await settleTiles();
        // Key may have landed on the bottom via gravity after the swap.
        await resolveBoard([]);
      }
      g.busy = false;
      force();
      await afterTurn();
      return;
    }

    if (findMatches(g.tiles).length > 0) {
      g.movesLeft--;
      g.movesMade++;
      await resolveBoard([aCell, bCell]);
      g.busy = false;
      force();
      await afterTurn();
    } else {
      swapTiles(aCell, bCell);
      sfx.invalid();
      buzz(25);
      force();
      await sleep(195);
      g.busy = false;
      force();
    }
  }

  async function activateSpecial(cell: string) {
    const tile = tileAt(cell);
    if (!tile || g.busy || g.phase !== "playing") return;
    g.busy = true;
    g.selected = null;
    g.hint = null;
    lastActionAt.current = Date.now();
    g.movesLeft--;
    g.movesMade++;
    const seed = new Set<string>([cell]);
    if (tile.special === "lineH") {
      for (let c = 0; c < 8; c++) seed.add(cellKey(tile.row, c));
    } else if (tile.special === "lineV") {
      for (let r = 0; r < 8; r++) seed.add(cellKey(r, tile.col));
    } else if (tile.special === "rainbow") {
      const counts = [0, 0, 0, 0, 0, 0];
      for (const t of g.tiles) if (t.color >= 0) counts[t.color] = (counts[t.color] ?? 0) + 1;
      let best = 0;
      for (let i = 1; i < 6; i++) if ((counts[i] ?? 0) > (counts[best] ?? 0)) best = i;
      for (const t of g.tiles) if (t.color === best) seed.add(cellKey(t.row, t.col));
    }
    // bomb: seed is just itself; computeClear expands + queues second blast
    await resolveBoard([], seed);
    g.busy = false;
    force();
    await afterTurn();
  }

  function cellFromPointer(e: React.PointerEvent): string | null {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * 8);
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * 8);
    if (r < 0 || r > 7 || c < 0 || c > 7) return null;
    return cellKey(r, c);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (g.busy || g.phase !== "playing") return;
    const cell = cellFromPointer(e);
    if (!cell) return;
    dragRef.current = { cell, x: e.clientX, y: e.clientY, swapped: false };
  }

  function onPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.swapped || g.busy || g.phase !== "playing") return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
    const [r, c] = parseKey(drag.cell);
    let target: string | null = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (c + Math.sign(dx) >= 0 && c + Math.sign(dx) < 8) target = cellKey(r, c + Math.sign(dx));
    } else if (r + Math.sign(dy) >= 0 && r + Math.sign(dy) < 8) {
      target = cellKey(r + Math.sign(dy), c);
    }
    drag.swapped = true;
    if (target && canSwapCells(drag.cell, target)) {
      void trySwap(drag.cell, target);
    } else if (target) {
      explainBlocked(drag.cell, target);
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.swapped || g.busy || g.phase !== "playing") return;
    const cell = cellFromPointer(e);
    if (!cell || cell !== drag.cell) return;
    handleTap(cell);
  }

  function canSwapCells(aCell: string, bCell: string): boolean {
    const a = tileAt(aCell);
    const b = tileAt(bCell);
    if (!a || !b) return false;
    if (g.obstacles.get(aCell)?.type === "frost" || g.obstacles.get(bCell)?.type === "frost") return false;
    return true;
  }

  function explainBlocked(aCell: string, bCell: string) {
    if (g.obstacles.get(aCell)?.type === "thorn" || g.obstacles.get(bCell)?.type === "thorn") {
      showMessage("Törnbusken står i vägen — matcha bredvid den!", 2600);
    } else {
      showMessage("Frusna kristaller kan inte flyttas — matcha dem två gånger!", 2600);
    }
    sfx.invalid();
  }

  function handleTap(cell: string) {
    lastActionAt.current = Date.now();
    g.hint = null;
    const tile = tileAt(cell);
    if (g.selected) {
      if (g.selected === cell) {
        if (tile && (tile.special === "lineH" || tile.special === "lineV" || tile.special === "bomb" || tile.special === "rainbow")) {
          void activateSpecial(cell);
        } else {
          g.selected = null;
          force();
        }
        return;
      }
      const [sr, sc] = parseKey(g.selected);
      const [r, c] = parseKey(cell);
      if (Math.abs(sr - r) + Math.abs(sc - c) === 1) {
        if (canSwapCells(g.selected, cell)) {
          void trySwap(g.selected, cell);
        } else {
          explainBlocked(g.selected, cell);
          g.selected = null;
          force();
        }
        return;
      }
    }
    if (!tile) {
      if (g.obstacles.get(cell)?.type === "thorn") explainBlocked(cell, cell);
      g.selected = null;
      force();
      return;
    }
    if (g.obstacles.get(cell)?.type === "frost") {
      explainBlocked(cell, cell);
      return;
    }
    g.selected = cell;
    sfx.select();
    force();
  }

  function restart() {
    let setup: BoardSetup;
    try {
      setup = createBoard(level);
    } catch {
      // Keep the current attempt untouched and offer a retry instead
      // of letting the throw crash the screen.
      showBoardError("Skogen kunde inte skapa ett nytt bräde.", "Försök igen", restart);
      return;
    }
    // A restart is a new attempt: fresh attempt id (so the rescue is
    // available again) and a new generation, which stops any async
    // loop still running for the previous attempt.
    generationRef.current++;
    const attemptId = newAttemptId();
    storeAttemptId(levelIdx, attemptId);
    gs.current = freshGameState(level, setup, "playing", attemptId);
    bonusSkipRef.current = false;
    setRescueError(null);
    setBoardError(null);
    lastActionAt.current = Date.now();
    force();
  }

  const thresholds = starThresholds(level);
  const starProgress = Math.min(1, g.score / (thresholds[2] ?? 1));
  const starsNow = g.score >= (thresholds[2] ?? Infinity) ? 3 : g.score >= (thresholds[1] ?? Infinity) ? 2 : g.score >= (thresholds[0] ?? Infinity) ? 1 : 0;
  const remainingUnits = remainingGoalUnits(level, progress);
  // "So close" is relative to the level's total goal size saved at the
  // attempt's start, capped at 5 units. An uncollected fairy key counts
  // as 2 units (see remainingGoalUnits).
  const rescueCloseLimit = Math.min(5, Math.ceil(0.25 * g.startGoalUnits));
  const rescueClose = remainingUnits > 0 && remainingUnits <= rescueCloseLimit && !g.rescueUsed;

  // Leaving the level on purpose ends the attempt, so the next entry is
  // a fresh attempt. A page reload runs no handler, which is exactly
  // what keeps the attempt (and its rescue lock) alive across reloads.
  const leaveAttempt = (next: () => void) => {
    clearStoredAttemptId(levelIdx);
    next();
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-3 pb-safe">
      {/* Header: back, level, score */}
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          aria-label="Tillbaka till kartan"
          onClick={() => leaveAttempt(onExit)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-white active:scale-95"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight font-bold">
            Nivå {levelIdx + 1} · {level.name}
          </p>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/35">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-all duration-500"
                style={{ width: `${starProgress * 100}%` }}
              />
            </div>
            {[0, 1, 2].map((i) => (
              <StarIcon key={i} filled={i < starsNow} className="h-4 w-4" />
            ))}
            <span className="font-display text-sm font-bold text-amber-200">{g.score.toLocaleString("sv-SE")}</span>
          </div>
        </div>
        <div
          className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-4 font-display ${
            g.movesLeft <= 5 ? "border-red-400 bg-red-500/25" : "border-amber-300/70 bg-black/30"
          }`}
          aria-label={`${g.movesLeft} drag kvar`}
        >
          <span className="text-xl leading-none font-extrabold">{g.movesLeft}</span>
          <span className="text-[10px] leading-none font-semibold tracking-wide uppercase">drag</span>
        </div>
      </div>

      {/* Goals */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Nivåns mål">
        {level.goals.map((goal, i) => (
          <GoalChip key={i} goal={goal} progress={progress} />
        ))}
        <button
          type="button"
          onClick={restart}
          aria-label="Starta om nivån"
          className="ml-auto rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white active:scale-95"
        >
          ↻ Börja om
        </button>
      </div>

      {/* Message banner */}
      <div className="flex h-9 items-center justify-center px-2">
        {g.message && (
          <p
            role="status"
            className="rounded-full bg-amber-300 px-4 py-1 text-center text-sm font-bold text-amber-950 shadow-lg"
            style={{ animation: "sg-pop-in 260ms ease-out" }}
          >
            {g.message}
          </p>
        )}
      </div>

      {/* Board */}
      <div className="flex flex-1 items-center justify-center pb-2">
        <div
          ref={boardRef}
          role="application"
          aria-label={`Spelbräde nivå ${levelIdx + 1}`}
          className="relative touch-none overflow-hidden rounded-[22px] border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.5)] select-none"
          style={{
            width: "min(94vw, 540px, calc(100dvh - 285px))",
            minWidth: "280px",
            aspectRatio: "1",
            background:
              "radial-gradient(120% 120% at 50% 0%, rgba(45,120,90,0.55), rgba(10,36,34,0.92) 70%)",
            animation: g.shake ? "sg-shake 300ms ease-in-out" : undefined,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          {/* checker + flower beds */}
          {Array.from({ length: 64 }, (_, i) => {
            const r = Math.floor(i / 8);
            const c = i % 8;
            const k = cellKey(r, c);
            const isFlower = g.flowers.has(k) || g.bloomed.has(k);
            return (
              <div
                key={k}
                className="absolute"
                style={{
                  width: "12.5%",
                  height: "12.5%",
                  left: `${c * 12.5}%`,
                  top: `${r * 12.5}%`,
                  background: (r + c) % 2 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.10)",
                }}
              >
                {isFlower && (
                  <div className="absolute inset-[3%]">
                    <FlowerBedArt bloomed={g.bloomed.has(k)} />
                  </div>
                )}
              </div>
            );
          })}

          {/* thorns (under nothing — they occupy the cell) */}
          {[...g.obstacles.entries()]
            .filter(([, o]) => o.type === "thorn")
            .map(([k]) => {
              const [r, c] = parseKey(k);
              return (
                <div
                  key={k}
                  className="absolute p-[2%]"
                  style={{ width: "12.5%", height: "12.5%", left: `${c * 12.5}%`, top: `${r * 12.5}%` }}
                >
                  <ThornArt />
                </div>
              );
            })}

          {/* tiles */}
          {g.tiles.map((tile) => {
            const cell = cellKey(tile.row, tile.col);
            const isSelected = g.selected === cell;
            const isHint = g.hint !== null && (g.hint.a === cell || g.hint.b === cell);
            const displayRow = tile.fromRow ?? tile.row;
            return (
              <div
                key={tile.id}
                className="sg-tile-move absolute top-0 left-0"
                style={{
                  width: "12.5%",
                  height: "12.5%",
                  transform: `translate(${tile.col * 100}%, ${displayRow * 100}%)`,
                  zIndex: tile.clearing ? 5 : 2,
                }}
              >
                <div
                  className={`absolute inset-[3.5%] ${tile.clearing ? "sg-tile-clearing" : ""} ${tile.born && !tile.clearing ? "sg-tile-born" : ""}`}
                  style={{
                    animation:
                      !tile.clearing && isSelected
                        ? "sg-selected 0.55s ease-in-out infinite"
                        : !tile.clearing && isHint
                          ? "sg-hint-pulse 0.8s ease-in-out infinite"
                          : undefined,
                    filter:
                      tile.special !== "none" && tile.special !== "key"
                        ? "drop-shadow(0 0 7px rgba(251,191,36,0.85))"
                        : "drop-shadow(0 3px 3px rgba(0,0,0,0.35))",
                  }}
                >
                  <CrystalArt color={tile.color} special={tile.special} />
                </div>
              </div>
            );
          })}

          {/* frost overlay above crystals */}
          {[...g.obstacles.entries()]
            .filter(([, o]) => o.type === "frost")
            .map(([k, o]) => {
              const [r, c] = parseKey(k);
              return (
                <div
                  key={k}
                  className="pointer-events-none absolute z-[6] p-[1.5%]"
                  style={{ width: "12.5%", height: "12.5%", left: `${c * 12.5}%`, top: `${r * 12.5}%` }}
                >
                  <FrostArt cracked={o.hp <= 1} />
                </div>
              );
            })}

          {/* particles */}
          {particles.map((p) => (
            <span
              key={p.id}
              className="pointer-events-none absolute z-20 rounded-full"
              style={
                {
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  width: p.size,
                  height: p.size,
                  background: p.color,
                  boxShadow: `0 0 8px ${p.color}`,
                  "--dx": `${p.dx}px`,
                  "--dy": `${p.dy}px`,
                  animation: "sg-particle 650ms ease-out forwards",
                } as React.CSSProperties
              }
            />
          ))}

          {/* floating scores */}
          {floats.map((f) => (
            <span
              key={f.id}
              className={`pointer-events-none absolute z-30 font-display font-extrabold whitespace-nowrap text-amber-200 ${
                f.big ? "text-2xl" : "text-lg"
              }`}
              style={{
                left: `${f.x}%`,
                top: `${f.y}%`,
                textShadow: "0 2px 8px rgba(0,0,0,0.7)",
                animation: "sg-float-score 950ms ease-out forwards",
              }}
            >
              {f.text}
            </span>
          ))}

          {/* combo word */}
          {g.combo && (
            <span
              key={g.combo.id}
              className="pointer-events-none absolute top-1/2 left-1/2 z-30 font-display text-4xl font-extrabold whitespace-nowrap text-white"
              style={{
                textShadow: "0 3px 0 #b81e5c, 0 6px 22px rgba(0,0,0,0.65)",
                animation: "sg-combo-text 900ms ease-out forwards",
              }}
            >
              {g.combo.text}
            </span>
          )}
        </div>
      </div>

      <p className="pb-2 text-center text-sm text-[var(--dim)]">
        Dra eller tryck på två kristaller för att byta plats. Dubbeltryck en specialbit för att släppa lös den!
      </p>

      {g.phase === "intro" && (
        <IntroModal
          level={level}
          levelIdx={levelIdx}
          onStart={() => {
            g.phase = "playing";
            lastActionAt.current = Date.now();
            force();
          }}
          onExit={() => leaveAttempt(onExit)}
        />
      )}
      {boardError && (
        <ModalShell>
          <h2 className="font-display text-2xl font-extrabold">Något trasslade sig i lunden</h2>
          <p role="alert" className="mt-2 text-[15px] text-emerald-100">
            {boardError.message}
          </p>
          <button
            type="button"
            onClick={() => {
              const retry = boardErrorRetryRef.current ?? retryInitialBoard;
              boardErrorRetryRef.current = null;
              setBoardError(null);
              retry();
            }}
            className="mt-6 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-3.5 font-display text-xl font-extrabold text-amber-950 shadow-[0_6px_0_#92600a] transition active:translate-y-1 active:shadow-none"
          >
            {boardError.retryLabel}
          </button>
          <button
            type="button"
            onClick={() => leaveAttempt(onExit)}
            className="mt-3 w-full py-2 font-semibold text-[var(--dim)]"
          >
            Tillbaka till kartan
          </button>
        </ModalShell>
      )}
      {(g.phase === "bonus" || g.phase === "won") && (
        <WinModal
          level={level}
          levelIdx={levelIdx}
          score={g.score}
          petals={g.petalsAwarded}
          counting={g.phase === "bonus"}
          bonusMovesLeft={g.bonusMovesLeft}
          bonusTick={g.bonusTick}
          winSaved={g.winSaved}
          winSaveFailed={g.winSaveFailed}
          onRetrySave={retrySaveWin}
          onSkipBonus={skipBonus}
          onNext={() => leaveAttempt(onNext)}
          onExit={() => leaveAttempt(onExit)}
          onGarden={() => leaveAttempt(onGarden)}
          onReplay={restart}
        />
      )}
      {g.phase === "lost" && (
        <LoseModal
          level={level}
          progress={progress}
          petals={petals}
          rescueClose={rescueClose}
          rescuePending={rescuePending}
          rescueError={rescueError}
          onRescue={() => void buyRescue()}
          onRetry={restart}
          onExit={() => leaveAttempt(onExit)}
        />
      )}
    </div>
  );
}

function GoalChip({
  goal,
  progress,
}: {
  goal: LevelDef["goals"][number];
  progress: {
    collected: number[];
    flowersLeft: number;
    thornsLeft: number;
    frostLeft: number;
    keyCollected: boolean;
  };
}) {
  let icon: React.ReactNode;
  let label: string;
  let done = false;
  switch (goal.type) {
    case "collect": {
      const left = Math.max(0, goal.count - (progress.collected[goal.color] ?? 0));
      done = left === 0;
      icon = (
        <span className="block h-6 w-6">
          <CrystalArt color={goal.color} special="none" />
        </span>
      );
      label = done ? "Klart!" : `${left} kvar`;
      break;
    }
    case "flowers":
      done = progress.flowersLeft === 0;
      icon = (
        <span className="block h-6 w-6">
          <FlowerBedArt bloomed={done} />
        </span>
      );
      label = done ? "Klart!" : `${progress.flowersLeft} blommor`;
      break;
    case "thorns":
      done = progress.thornsLeft === 0;
      icon = (
        <span className="block h-6 w-6">
          <ThornArt />
        </span>
      );
      label = done ? "Klart!" : `${progress.thornsLeft} törn`;
      break;
    case "frost":
      done = progress.frostLeft === 0;
      icon = (
        <span className="block h-6 w-6">
          <FrostArt cracked={false} />
        </span>
      );
      label = done ? "Klart!" : `${progress.frostLeft} frost`;
      break;
    case "key":
      done = progress.keyCollected;
      icon = (
        <span className="block h-6 w-6">
          <CrystalArt color={-2} special="key" />
        </span>
      );
      label = done ? "Hemma!" : "Nyckeln ner!";
      break;
  }
  return (
    <span
      className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 font-display text-sm font-bold ${
        done ? "bg-emerald-400/25 text-emerald-100" : "bg-black/30 text-white"
      }`}
    >
      {icon}
      {label}
      {done && <span aria-hidden="true">✓</span>}
    </span>
  );
}

function goalText(goal: LevelDef["goals"][number], level: LevelDef): string {
  switch (goal.type) {
    case "collect":
      return `Samla ${goal.count} ${COLORS[goal.color]?.name ?? ""} kristaller`;
    case "flowers":
      return `Få ${level.flowers?.length ?? 0} blommor att blomma`;
    case "thorns":
      return `Rensa ${level.thorns?.length ?? 0} törnbuskar`;
    case "frost":
      return `Tina ${level.frost?.length ?? 0} frusna kristaller`;
    case "key":
      return "Få ner fenyckeln till botten";
  }
}

function ModalShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 pb-safe sm:items-center">
      <div
        className="w-full max-w-sm rounded-[26px] border border-white/20 bg-gradient-to-b from-[#17453d] to-[#0d2f2b] p-6 text-center shadow-2xl"
        style={{ animation: "sg-modal-in 320ms cubic-bezier(0.34,1.4,0.64,1)" }}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  );
}

function IntroModal({
  level,
  levelIdx,
  onStart,
  onExit,
}: {
  level: LevelDef;
  levelIdx: number;
  onStart: () => void;
  onExit: () => void;
}) {
  return (
    <ModalShell>
      <p className="font-display text-sm font-bold tracking-widest text-amber-300 uppercase">
        Nivå {levelIdx + 1}
      </p>
      <h2 className="mt-1 font-display text-3xl font-extrabold">{level.name}</h2>
      <ul className="mt-4 space-y-2 text-left">
        {level.goals.map((goal, i) => (
          <li key={i} className="flex items-center gap-3 rounded-2xl bg-black/25 px-4 py-2.5 font-semibold">
            <span className="block h-8 w-8 shrink-0">
              {goal.type === "collect" && <CrystalArt color={goal.color} special="none" />}
              {goal.type === "flowers" && <FlowerBedArt bloomed />}
              {goal.type === "thorns" && <ThornArt />}
              {goal.type === "frost" && <FrostArt cracked={false} />}
              {goal.type === "key" && <CrystalArt color={-2} special="key" />}
            </span>
            {goalText(goal, level)}
          </li>
        ))}
        <li className="flex items-center gap-3 rounded-2xl bg-black/25 px-4 py-2.5 font-semibold">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[3px] border-amber-300/80 font-display text-sm font-extrabold">
            {level.moves}
          </span>
          Du har {level.moves} drag
        </li>
      </ul>
      {level.intro && <p className="mt-4 text-[15px] leading-snug text-emerald-100">{level.intro}</p>}
      <button
        type="button"
        onClick={onStart}
        className="mt-6 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-3.5 font-display text-xl font-extrabold text-amber-950 shadow-[0_6px_0_#92600a] transition active:translate-y-1 active:shadow-none"
      >
        Spela!
      </button>
      <button type="button" onClick={onExit} className="mt-3 w-full py-2 font-semibold text-[var(--dim)]">
        Tillbaka till kartan
      </button>
    </ModalShell>
  );
}

function WinModal({
  level,
  levelIdx,
  score,
  petals,
  counting,
  bonusMovesLeft,
  bonusTick,
  winSaved,
  winSaveFailed,
  onRetrySave,
  onSkipBonus,
  onNext,
  onExit,
  onGarden,
  onReplay,
}: {
  level: LevelDef;
  levelIdx: number;
  score: number;
  petals: number;
  /** true while bonus moves are still ticking down */
  counting: boolean;
  bonusMovesLeft: number;
  bonusTick: number;
  /** server confirmed the save; only then are petals shown as credited */
  winSaved: boolean;
  /** save unconfirmed (server may already have saved): say so, never show petals */
  winSaveFailed: boolean;
  onRetrySave: () => void;
  onSkipBonus: () => void;
  onNext: () => void;
  onExit: () => void;
  onGarden: () => void;
  onReplay: () => void;
}) {
  const isLast = levelIdx >= LEVELS.length - 1;
  // During the countdown stars fill strictly as score passes each
  // threshold; once finished, starsForScore guarantees at least one star
  // for completing the level.
  const thresholds = starThresholds(level);
  const thresholdStars =
    score >= (thresholds[2] ?? Infinity)
      ? 3
      : score >= (thresholds[1] ?? Infinity)
        ? 2
        : score >= (thresholds[0] ?? Infinity)
          ? 1
          : 0;
  const shownStars = counting ? thresholdStars : starsForScore(level, score);

  // Chime when a new star fills in after the modal has appeared (stars
  // already earned before the countdown pop in silently with the modal).
  const prevStarsRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevStarsRef.current;
    prevStarsRef.current = shownStars;
    if (prev !== null && shownStars > prev) {
      sfx.star(shownStars - 1);
      buzz(25);
    }
  }, [shownStars]);

  return (
    <ModalShell>
      <div className="relative">
        {Array.from({ length: 26 }, (_, i) => {
          const angle = (i / 26) * Math.PI * 2;
          const dist = 90 + (i % 5) * 26;
          return (
            <span
              key={i}
              className="pointer-events-none absolute top-6 left-1/2 rounded-full"
              style={
                {
                  width: 7,
                  height: 7,
                  background: COLORS[i % 6]?.light ?? "#fde68a",
                  "--dx": `${Math.cos(angle) * dist}px`,
                  "--dy": `${Math.sin(angle) * dist * 0.7}px`,
                  animation: `sg-particle 1100ms ease-out ${i * 18}ms forwards`,
                  opacity: 0,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
      <h2 className="font-display text-3xl font-extrabold">
        {isLast && !counting ? "Hela Sagolunden blommar!" : "Nivå klar!"}
      </h2>
      <div className="mt-3 flex items-end justify-center gap-2" aria-label={`${shownStars} av 3 stjärnor`}>
        {[0, 1, 2].map((i) => {
          const filled = i < shownStars;
          return (
            <span
              key={`${i}-${filled ? "filled" : "empty"}`}
              style={
                filled
                  ? { animation: "sg-star-in 480ms cubic-bezier(0.34,1.56,0.64,1)" }
                  : { opacity: 0.35 }
              }
              className={i === 1 ? "-translate-y-2" : ""}
            >
              <StarIcon filled={filled} className={i === 1 ? "h-20 w-20" : "h-14 w-14"} />
            </span>
          );
        })}
      </div>
      <div className="relative mt-2">
        <p className="font-display text-2xl font-extrabold text-amber-200" aria-live="polite">
          {score.toLocaleString("sv-SE")} poäng
        </p>
        {counting && bonusTick > 0 && (
          <span
            key={bonusTick}
            className="pointer-events-none absolute -top-1 left-1/2 font-display text-xl font-extrabold whitespace-nowrap text-amber-300"
            style={{
              textShadow: "0 2px 8px rgba(0,0,0,0.7)",
              animation: "sg-float-score 950ms ease-out forwards",
            }}
            aria-hidden="true"
          >
            +{BONUS_POINTS_PER_MOVE}
          </span>
        )}
      </div>
      {counting ? (
        <>
          <p className="mt-2 text-[15px] text-emerald-100">
            {bonusMovesLeft > 0 ? (
              <>
                Bonus för drag kvar:{" "}
                <span className="font-display text-lg font-extrabold text-white">
                  {bonusMovesLeft} drag
                </span>{" "}
                · +{BONUS_POINTS_PER_MOVE} poäng per drag
              </>
            ) : (
              "Bonusdragen är slut — vilken fin seger!"
            )}
          </p>
          <button
            type="button"
            onClick={onSkipBonus}
            className="mt-6 w-full rounded-full bg-white/12 py-3 font-display text-lg font-extrabold text-white transition active:scale-95"
          >
            Hoppa över
          </button>
        </>
      ) : (
        <>
          {winSaveFailed ? (
            <>
              <p role="alert" className="mt-1 min-h-6 font-semibold text-red-200">
                Kunde inte bekräfta sparandet – segern kan redan vara sparad.
              </p>
              <button
                type="button"
                onClick={onRetrySave}
                className="mt-3 w-full rounded-full bg-white/12 py-3 font-display text-lg font-extrabold text-white transition active:scale-95"
              >
                Försök spara igen
              </button>
            </>
          ) : (
            <p className="mt-1 flex min-h-6 items-center justify-center gap-1.5 font-semibold text-pink-200">
              {winSaved ? (
                <>
                  <PetalIcon className="h-5 w-5" /> +{petals} kronblad till trädgården
                </>
              ) : (
                "Sparar din seger…"
              )}
            </p>
          )}
          {!isLast && (
            <button
              type="button"
              onClick={onNext}
              className="mt-6 w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-3.5 font-display text-xl font-extrabold text-amber-950 shadow-[0_6px_0_#92600a] transition active:translate-y-1 active:shadow-none"
            >
              Nästa nivå →
            </button>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={onReplay} className="rounded-full bg-white/10 py-2.5 font-display font-bold active:scale-95">
              Spela igen
            </button>
            <button type="button" onClick={onGarden} className="rounded-full bg-white/10 py-2.5 font-display font-bold active:scale-95">
              Trädgården
            </button>
            <button type="button" onClick={onExit} className="rounded-full bg-white/10 py-2.5 font-display font-bold active:scale-95">
              Kartan
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}

function LoseModal({
  level,
  progress,
  petals,
  rescueClose,
  rescuePending,
  rescueError,
  onRescue,
  onRetry,
  onExit,
}: {
  level: LevelDef;
  progress: GoalProgress;
  /** player's saved petal balance */
  petals: number;
  /** close enough to the goal (and rescue not yet used) to offer extra moves */
  rescueClose: boolean;
  rescuePending: boolean;
  rescueError: string | null;
  onRescue: () => void;
  onRetry: () => void;
  onExit: () => void;
}) {
  const remaining: string[] = [];
  for (const goal of level.goals) {
    if (goal.type === "collect") {
      const left = goal.count - (progress.collected[goal.color] ?? 0);
      if (left > 0) remaining.push(`bara ${left} ${COLORS[goal.color]?.name ?? ""} kristaller kvar`);
    } else if (goal.type === "flowers" && progress.flowersLeft > 0) {
      remaining.push(`bara ${progress.flowersLeft} blommor kvar`);
    } else if (goal.type === "thorns" && progress.thornsLeft > 0) {
      remaining.push(`bara ${progress.thornsLeft} törnbuskar kvar`);
    } else if (goal.type === "frost" && progress.frostLeft > 0) {
      remaining.push(`bara ${progress.frostLeft} frusna kristaller kvar`);
    } else if (goal.type === "key" && !progress.keyCollected) {
      remaining.push("nyckeln var nästan nere");
    }
  }
  const canAffordRescue = petals >= EXTRA_MOVES_PRICE;
  return (
    <ModalShell>
      <div className="mx-auto h-20 w-20" style={{ animation: "sg-bob 2.4s ease-in-out infinite" }}>
        <CrystalArt color={0} special="none" />
      </div>
      <h2 className="mt-2 font-display text-3xl font-extrabold">Så nära!</h2>
      <p className="mt-2 text-[15px] text-emerald-100">
        {remaining.length > 0
          ? `Det var ${remaining.join(" och ")}. Skogen tror på dig, väktare!`
          : "Skogen tror på dig, väktare!"}
      </p>
      {rescueClose && canAffordRescue && (
        <>
          <button
            type="button"
            onClick={onRescue}
            disabled={rescuePending}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-pink-400 to-pink-600 py-3.5 font-display text-xl font-extrabold text-white shadow-[0_6px_0_#9d174d] transition active:translate-y-1 active:shadow-none disabled:opacity-60"
          >
            <PetalIcon className="h-6 w-6" />
            {rescuePending ? "Hämtar extra drag…" : `Tre extra drag – ${EXTRA_MOVES_PRICE} kronblad`}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-pink-200">
            Du har <PetalIcon className="h-4 w-4" /> {petals} kronblad
          </p>
        </>
      )}
      {rescueClose && !canAffordRescue && (
        <>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-6 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-white/12 py-3.5 font-display text-xl font-extrabold text-white/45"
          >
            <PetalIcon className="h-6 w-6 opacity-50" />
            Tre extra drag – {EXTRA_MOVES_PRICE} kronblad
          </button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-pink-200">
            Du har {petals}, behöver {EXTRA_MOVES_PRICE}
          </p>
        </>
      )}
      {rescueError && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-100">
          {rescueError}
        </p>
      )}
      <button
        type="button"
        onClick={onRetry}
        className={`w-full rounded-full bg-gradient-to-b from-amber-300 to-amber-500 py-3.5 font-display text-xl font-extrabold text-amber-950 shadow-[0_6px_0_#92600a] transition active:translate-y-1 active:shadow-none ${
          rescueClose ? "mt-4" : "mt-6"
        }`}
      >
        Försök igen
      </button>
      <button type="button" onClick={onExit} className="mt-3 w-full py-2 font-semibold text-[var(--dim)]">
        Tillbaka till kartan
      </button>
    </ModalShell>
  );
}
