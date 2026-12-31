// Typed local API for the standalone Sagolunden app.
//
// Same method names and response shapes as the Space server actions
// (getState, completeLevel, buyGardenItem, buyExtraMoves,
// getRescueAttempt, claimDailyGift, setSound, resetProgress), but
// backed by the localStorage store in ./local-store.ts instead of a
// Bun/SQLite server — see that file for why there is no server on
// sagolunden.axenhorn.app. Client code (App.tsx, PlayScreen.tsx)
// calls this module unchanged.

import { localStore, type PlayerState } from "./local-store";

export const api = {
  getState: (_args: Record<string, never>): Promise<PlayerState> =>
    localStore.getState(),
  completeLevel: (args: { level: number; score: number }) =>
    localStore.completeLevel(args),
  buyGardenItem: (args: { itemId: string }) => localStore.buyGardenItem(args),
  buyExtraMoves: (args: { attemptId: string; level: number }) =>
    localStore.buyExtraMoves(args),
  getRescueAttempt: (args: { attemptId: string }) =>
    localStore.getRescueAttempt(args),
  claimDailyGift: (_args: Record<string, never>) => localStore.claimDailyGift(),
  setSound: (args: { on: boolean }) => localStore.setSound(args),
  resetProgress: (_args: Record<string, never>) => localStore.resetProgress(),
};

export type ApiResponse<T, K extends keyof T> = T[K] extends (
  ...args: never[]
) => infer R
  ? Awaited<R>
  : never;
export type ApiRequest<T, K extends keyof T> = T[K] extends (
  arg: infer A,
  ...rest: never[]
) => unknown
  ? A
  : never;
export type { PlayerState };
