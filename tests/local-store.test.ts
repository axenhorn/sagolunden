// Tests for the standalone localStorage store (src/local-store.ts).
// Mirrors the key guarantees the Space server tests proved for the
// Bun/SQLite actions: first-win-only petals, replay keeps best
// stars/score without new petals, rescue is idempotent per attempt
// and charges exactly once, daily gift is once per day, and a score
// above the level cap is rejected. Run: bun test tests/
//
// localStorage does not exist in bun test, so a minimal in-memory
// stand-in is installed on globalThis before importing the store.

import { describe, expect, test, beforeEach } from "bun:test";

const memory = new Map<string, string>();
// @ts-expect-error test stand-in for window.localStorage
globalThis.window = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
};

const { localStore, STORAGE_KEY } = await import("../src/local-store");
const { maxScoreForLevel, LEVELS } = await import("../src/game-rules");

beforeEach(() => memory.clear());

describe("getState / completeLevel", () => {
  test("starts empty: level 1 unlocked, 0 petals", async () => {
    const s = await localStore.getState();
    expect(s.petals).toBe(0);
    expect(s.unlockedLevel).toBe(1);
    expect(s.results).toEqual([]);
    expect(s.dailyGiftAvailable).toBe(true);
  });

  test("first win awards petals once; replay keeps best, awards none", async () => {
    const first = await localStore.completeLevel({ level: 1, score: 25000 });
    expect(first.stars).toBeGreaterThanOrEqual(1);
    expect(first.petalsAwarded).toBeGreaterThan(0);
    const afterFirst = await localStore.getState();
    expect(afterFirst.unlockedLevel).toBe(2);
    expect(afterFirst.petals).toBe(first.petalsAwarded);

    const replay = await localStore.completeLevel({ level: 1, score: 30000 });
    expect(replay.petalsAwarded).toBe(0);
    const afterReplay = await localStore.getState();
    expect(afterReplay.petals).toBe(first.petalsAwarded);
    expect(afterReplay.results[0].bestScore).toBe(30000);
  });

  test("score above the level cap is rejected and banks nothing", async () => {
    const cap = maxScoreForLevel(LEVELS[0]);
    await expect(
      localStore.completeLevel({ level: 1, score: cap + 1 }),
    ).rejects.toThrow();
    const s = await localStore.getState();
    expect(s.petals).toBe(0);
    expect(s.results).toEqual([]);
  });
});

describe("buyExtraMoves", () => {
  test("charges 15 once per attempt; retry grants without charging", async () => {
    // Earn petals first: win level 1.
    await localStore.completeLevel({ level: 1, score: 25000 });
    const before = (await localStore.getState()).petals;
    const attemptId = "attempt-test-12345678";
    const first = await localStore.buyExtraMoves({ attemptId, level: 1 });
    expect(first.ok).toBe(true);
    expect(first.alreadyGranted).toBe(false);
    expect(first.movesGranted).toBe(3);
    const afterFirst = (await localStore.getState()).petals;
    expect(afterFirst).toBe(before - 15);

    const retry = await localStore.buyExtraMoves({ attemptId, level: 1 });
    expect(retry.ok).toBe(true);
    expect(retry.alreadyGranted).toBe(true);
    expect(retry.movesGranted).toBe(3);
    expect((await localStore.getState()).petals).toBe(afterFirst);
  });

  test("rescue for another level is refused", async () => {
    await localStore.completeLevel({ level: 1, score: 25000 });
    const attemptId = "attempt-test-87654321";
    await localStore.buyExtraMoves({ attemptId, level: 1 });
    const wrong = await localStore.buyExtraMoves({ attemptId, level: 2 });
    expect(wrong.ok).toBe(false);
  });

  test("cannot afford rescue without petals", async () => {
    const r = await localStore.buyExtraMoves({ attemptId: "attempt-test-00000001", level: 1 });
    expect(r.ok).toBe(false);
    expect(r.movesGranted).toBe(0);
  });
});

describe("daily gift, garden, sound, reset", () => {
  test("daily gift pays 15 once per day", async () => {
    const first = await localStore.claimDailyGift();
    expect(first.ok).toBe(true);
    expect(first.petalsAwarded).toBe(15);
    const second = await localStore.claimDailyGift();
    expect(second.ok).toBe(false);
    expect(second.petalsAwarded).toBe(0);
    expect((await localStore.getState()).petals).toBe(15);
  });

  test("garden purchase deducts and cannot be bought twice", async () => {
    await localStore.claimDailyGift();
    await localStore.completeLevel({ level: 1, score: 25000 });
    const petals = (await localStore.getState()).petals;
    const buy = await localStore.buyGardenItem({ itemId: "blomsterbadd" });
    expect(buy.ok).toBe(true);
    expect((await localStore.getState()).petals).toBe(petals - 20);
    const again = await localStore.buyGardenItem({ itemId: "blomsterbadd" });
    expect(again.ok).toBe(false);
  });

  test("reset clears everything", async () => {
    await localStore.completeLevel({ level: 1, score: 25000 });
    await localStore.claimDailyGift();
    const reset = await localStore.resetProgress();
    expect(reset.state.petals).toBe(0);
    expect(reset.state.unlockedLevel).toBe(1);
    expect(reset.state.results).toEqual([]);
    expect(reset.state.gardenItems).toEqual([]);
  });

  test("progress survives a reload (same storage key)", async () => {
    await localStore.completeLevel({ level: 1, score: 25000 });
    expect(memory.has(STORAGE_KEY)).toBe(true);
    const s = await localStore.getState();
    expect(s.results.length).toBe(1);
  });
});
