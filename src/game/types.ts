import type { SfxName } from "./audio";

export type GameId = "fruit" | "space" | "block" | "tile";

export type GameApi = {
  t: (key: string, vars?: Record<string, string | number>) => string;
  sfx: (name: SfxName) => void;
  buzz: (ms: number) => void;
  paused: () => boolean;
  getLevel: () => number;
  getBest: () => number;
  onBest: (score: number) => void;
  finish: (score: number, cleared: boolean) => void;
  onCoins: (n: number) => void;
  onStars: (runStars: number) => void;
  refresh: (() => void) | null;
  restart: (() => void) | null;
  commit: (() => void) | null;
};

export type GameHandle = { current: GameApi };
