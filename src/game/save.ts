import { create } from "zustand";
import type { GameId } from "./types";

export const LANGS = [
  ["en", "English"],
  ["hi", "हिन्दी"],
  ["my", "မြန်မာ"],
  ["th", "ไทย"],
  ["zh", "中文"],
  ["es", "Español"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["pt", "Português"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["ar", "العربية"],
  ["ru", "Русский"],
  ["id", "Indonesia"],
  ["vi", "Tiếng Việt"],
  ["it", "Italiano"],
] as const;

export type Lang = (typeof LANGS)[number][0];

const KEY = "arcade-hub-v1";

export type Save = {
  version: 1;
  name: string;
  coins: number;
  totalScore: number;
  gamesPlayed: number;
  xp: number;
  starsTotal: number;
  bestStarsRun: number;
  langChanged: boolean;
  best: Record<GameId, number>;
  level: Record<GameId, number>;
  achievements: string[];
  settings: {
    lang: Lang;
    music: boolean;
    sfx: boolean;
    vibration: boolean;
  };
};

export const ACHIEVEMENTS: { id: string; title: string; desc: string; test: (s: Save) => boolean }[] = [
  { id: "first", title: "ach_first", desc: "ach_first_d", test: (s) => s.gamesPlayed >= 1 },
  { id: "fruit", title: "ach_fruit", desc: "ach_fruit_d", test: (s) => s.level.fruit > 1 },
  { id: "block", title: "ach_block", desc: "ach_block_d", test: (s) => s.level.block > 1 },
  { id: "tile", title: "ach_tile", desc: "ach_tile_d", test: (s) => s.level.tile > 1 },
  { id: "space", title: "ach_space", desc: "ach_space_d", test: (s) => s.level.space > 1 },
  { id: "coins", title: "ach_coins", desc: "ach_coins_d", test: (s) => s.coins >= 50 },
  { id: "games", title: "ach_games", desc: "ach_games_d", test: (s) => s.gamesPlayed >= 5 },
  { id: "score", title: "ach_score", desc: "ach_score_d", test: (s) => s.totalScore >= 1000 },
  { id: "lang", title: "ach_lang", desc: "ach_lang_d", test: (s) => s.langChanged },
  { id: "star", title: "ach_star", desc: "ach_star_d", test: (s) => s.bestStarsRun >= 15 },
];

export function fresh(): Save {
  return {
    version: 1,
    name: "Pilot",
    coins: 0,
    totalScore: 0,
    gamesPlayed: 0,
    xp: 0,
    starsTotal: 0,
    bestStarsRun: 0,
    langChanged: false,
    best: { fruit: 0, space: 0, block: 0, tile: 0 },
    level: { fruit: 1, space: 1, block: 1, tile: 1 },
    achievements: [],
    settings: { lang: "en", music: true, sfx: true, vibration: true },
  };
}

function isLang(v: unknown): v is Lang {
  return LANGS.some(([id]) => id === v);
}

function merge(raw: unknown): Save {
  const base = fresh();
  if (!raw || typeof raw !== "object") return base;
  const p = raw as Partial<Save>;
  const settings = { ...base.settings, ...(p.settings ?? {}) };
  if (!isLang(settings.lang)) settings.lang = "en";
  return {
    ...base,
    ...p,
    version: 1,
    name: typeof p.name === "string" && p.name.trim() ? p.name.slice(0, 16) : base.name,
    coins: num(p.coins),
    totalScore: num(p.totalScore),
    gamesPlayed: num(p.gamesPlayed),
    xp: num(p.xp),
    starsTotal: num(p.starsTotal),
    bestStarsRun: num(p.bestStarsRun),
    langChanged: Boolean(p.langChanged),
    best: { ...base.best, ...(p.best ?? {}) },
    level: {
      fruit: Math.max(1, num(p.level?.fruit) || 1),
      space: Math.max(1, num(p.level?.space) || 1),
      block: Math.max(1, num(p.level?.block) || 1),
      tile: Math.max(1, num(p.level?.tile) || 1),
    },
    achievements: Array.isArray(p.achievements) ? p.achievements.filter((x) => typeof x === "string") : [],
    settings,
  };
}

function num(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

function migrateOld(base: Save): Save {
  try {
    const old = JSON.parse(localStorage.getItem("hub") || "null") as {
      fruit?: number;
      tile?: number;
      bl?: number;
      block?: number;
    } | null;
    if (!old || typeof old !== "object") return base;
    const next = { ...base, level: { ...base.level }, best: { ...base.best } };
    if (typeof old.fruit === "number") next.level.fruit = Math.max(1, old.fruit);
    if (typeof old.tile === "number") next.level.tile = Math.max(1, old.tile);
    if (typeof old.bl === "number") next.level.block = Math.max(1, old.bl);
    if (typeof old.block === "number") next.best.block = Math.max(0, old.block);
    return next;
  } catch {
    return base;
  }
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(JSON.parse(raw));
  } catch {
    /* fall through */
  }
  return migrateOld(fresh());
}

function persist(s: Save) {
  try {
    const json = JSON.stringify(s);
    localStorage.setItem(KEY, json);
    localStorage.setItem(KEY + "-bak", json);
  } catch {
    /* private mode */
  }
}

function withAch(s: Save): Save {
  const have = new Set(s.achievements);
  for (const a of ACHIEVEMENTS) if (a.test(s)) have.add(a.id);
  return { ...s, achievements: [...have] };
}

export function playerLevel(xp: number) {
  return 1 + Math.floor(xp / 100);
}

let lastPlayed = 0;

type Store = Save & {
  hydrated: boolean;
  hydrate: () => void;
  setName: (name: string) => void;
  setSetting: <K extends keyof Save["settings"]>(key: K, value: Save["settings"][K]) => void;
  markPlayed: () => void;
  addCoins: (n: number) => void;
  noteStars: (runStars: number) => void;
  pokeBest: (game: GameId, score: number) => void;
  finishRun: (game: GameId, score: number, cleared: boolean) => void;
  resetProgress: () => void;
};

function commit(set: (p: Partial<Store>) => void, next: Save) {
  const saved = withAch(next);
  persist(saved);
  set(saved);
}

export const useHub = create<Store>((set, get) => ({
  ...fresh(),
  hydrated: false,
  hydrate: () => {
    if (get().hydrated) return;
    set({ ...loadSave(), hydrated: true });
  },
  setName: (name) => {
    const clean = name.replace(/\s+/g, " ").trim().slice(0, 16);
    commit(set, { ...get(), name: clean || "Pilot" });
  },
  setSetting: (key, value) => {
    const s = get();
    const settings = { ...s.settings, [key]: value };
    const langChanged = key === "lang" && value !== s.settings.lang ? true : s.langChanged;
    commit(set, { ...s, settings, langChanged });
  },
  markPlayed: () => {
    const now = Date.now();
    if (now - lastPlayed < 700) return;
    lastPlayed = now;
    const s = get();
    commit(set, { ...s, gamesPlayed: s.gamesPlayed + 1, xp: s.xp + 5 });
  },
  addCoins: (n) => {
    if (!Number.isFinite(n) || n <= 0) return;
    const s = get();
    commit(set, { ...s, coins: s.coins + Math.floor(n) });
  },
  noteStars: (runStars) => {
    const s = get();
    commit(set, {
      ...s,
      starsTotal: s.starsTotal + 1,
      bestStarsRun: Math.max(s.bestStarsRun, runStars),
    });
  },
  pokeBest: (game, score) => {
    const s = get();
    if (score <= s.best[game]) return;
    commit(set, { ...s, best: { ...s.best, [game]: Math.floor(score) } });
  },
  finishRun: (game, score, cleared) => {
    const s = get();
    const safe = Math.max(0, Math.floor(score));
    const level = { ...s.level };
    let coins = s.coins;
    let xp = s.xp;
    if (safe > 0 || cleared) xp += 8 + Math.floor(safe / 30);
    if (cleared) {
      level[game] = s.level[game] + 1;
      coins += game === "space" ? 25 : 20;
      xp += 40;
    }
    commit(set, {
      ...s,
      level,
      coins,
      xp,
      totalScore: s.totalScore + safe,
      best: { ...s.best, [game]: Math.max(s.best[game], safe) },
    });
  },
  resetProgress: () => {
    const s = get();
    const next = fresh();
    next.name = s.name;
    next.settings = { ...s.settings };
    next.langChanged = s.langChanged;
    persist(next);
    set({ ...next, hydrated: true });
  },
}));
