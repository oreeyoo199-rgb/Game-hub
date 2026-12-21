import { clearModal, showModal } from "./modal";
import type { GameHandle } from "./types";

const SHAPES: number[][][] = [
  [[1]],
  [[1, 1]],
  [[1, 1, 1]],
  [[1, 1, 1, 1]],
  [[1], [1]],
  [[1], [1], [1]],
  [[1], [1], [1], [1]],
  [
    [1, 1],
    [1, 1],
  ],
  [
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1],
  ],
  [
    [1, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [1, 1, 1],
    [1, 0, 0],
  ],
  [
    [1, 1, 1],
    [0, 1, 0],
  ],
  [
    [1, 1, 0],
    [0, 1, 1],
  ],
  [
    [0, 1],
    [0, 1],
    [1, 1],
  ],
];
const COLORS = ["#ff4d6d", "#ffb703", "#9b5de5", "#2dc653", "#3a86ff", "#ff7b00"];

type Piece = { m: number[][]; c: number } | null;

export function mountBlock(root: HTMLElement, api: GameHandle) {
  root.className = "game-root";
  root.replaceChildren();
  const hud = document.createElement("div");
  hud.className = "ghud";
  const board = document.createElement("div");
  board.className = "bb";
  const pcs = document.createElement("div");
  pcs.className = "pcs";
  const hint = document.createElement("p");
  hint.className = "hint";
  root.append(hud, board, pcs, hint);

  let bg = Array(64).fill(0);
  let pieces: Piece[] = [];
  let score = 0;
  let goal = 120;
  let runLevel = 1;
  let settled = false;
  let ended = false;
  let lock = false;
  let gen = 0;
  let drag: number | null = null;
  let ghost: HTMLDivElement | null = null;
  const ac = new AbortController();

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  function fits(p: NonNullable<Piece>, r: number, c: number) {
    return p.m.every((row, y) =>
      row.every((v, x) => !v || (r + y >= 0 && r + y < 8 && c + x >= 0 && c + x < 8 && !bg[(r + y) * 8 + c + x])),
    );
  }

  function anyFit(p: NonNullable<Piece>) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (fits(p, r, c)) return true;
    return false;
  }

  function newPieces() {
    const pool = SHAPES.slice(Math.min(runLevel >> 1, 5), Math.min(8 + runLevel, SHAPES.length));
    pieces = [0, 1, 2].map(() => ({
      m: pool[Math.floor(Math.random() * pool.length)],
      c: 1 + Math.floor(Math.random() * 6),
    }));
  }

  function paint() {
    const t = api.current.t;
    hud.innerHTML = "";
    const cells: [string, string][] = [
      [t("level"), String(runLevel)],
      [t("score"), `${score}/${goal}`],
      [t("best"), String(api.current.getBest())],
    ];
    for (const [k, v] of cells) {
      const d = document.createElement("div");
      const s = document.createElement("span");
      s.textContent = k;
      const b = document.createElement("b");
      b.textContent = v;
      d.append(s, b);
      hud.append(d);
    }
    hint.textContent = t("hintBlock");
    board.replaceChildren();
    bg.forEach((v) => {
      const cell = document.createElement("i");
      if (v) {
        cell.className = "on";
        cell.style.background = COLORS[v - 1];
      }
      board.append(cell);
    });
    pcs.replaceChildren();
    pieces.forEach((p, i) => {
      const slot = document.createElement("div");
      slot.className = "slot";
      if (p) {
        const mini = document.createElement("div");
        mini.className = "mini";
        mini.style.gridTemplateColumns = `repeat(${p.m[0].length}, 18px)`;
        p.m.forEach((row) =>
          row.forEach((v) => {
            const d = document.createElement("i");
            if (v) {
              d.style.background = COLORS[p.c - 1];
              d.className = "on";
            }
            mini.append(d);
          }),
        );
        slot.append(mini);
        slot.addEventListener("pointerdown", (e) => startDrag(i, e));
      }
      pcs.append(slot);
    });
  }

  function finish(cleared: boolean) {
    if (settled) return;
    settled = true;
    ended = true;
    lock = true;
    api.current.onBest(score);
    api.current.finish(score, cleared);
    api.current.sfx(cleared ? "win" : "over");
    const t = api.current.t;
    showModal(
      root,
      cleared ? t("cleared") : t("gameOver"),
      cleared ? t("levelClearBody", { score }) : t("overBody", { score }),
      cleared ? t("next") : t("retry"),
      () => start(),
    );
  }

  function start() {
    gen++;
    clearModal(root);
    ghost?.remove();
    ghost = null;
    drag = null;
    runLevel = api.current.getLevel();
    bg = Array(64).fill(0);
    for (let i = 0; i < Math.min(3 + runLevel * 2, 22); i++) {
      bg[Math.floor(Math.random() * 64)] = 1 + Math.floor(Math.random() * 6);
    }
    score = 0;
    goal = 120 + runLevel * 80;
    settled = false;
    ended = false;
    lock = false;
    newPieces();
    paint();
  }

  function startDrag(i: number, e: PointerEvent) {
    if (lock || ended || api.current.paused() || !pieces[i]) return;
    e.preventDefault();
    drag = i;
    const p = pieces[i]!;
    api.current.sfx("click");
    const cs = board.clientWidth / 8;
    ghost = document.createElement("div");
    ghost.className = "ghost";
    ghost.style.gridTemplateColumns = `repeat(${p.m[0].length}, ${cs}px)`;
    p.m.forEach((row) =>
      row.forEach((v) => {
        const d = document.createElement("i");
        d.style.width = `${cs}px`;
        d.style.height = `${cs}px`;
        if (v) {
          d.style.background = COLORS[p.c - 1];
          d.className = "on";
        }
        ghost!.append(d);
      }),
    );
    document.body.append(ghost);
    moveDrag(e);
  }

  function targetOf(e: PointerEvent) {
    const p = pieces[drag!]!;
    const cs = board.clientWidth / 8;
    const br = board.getBoundingClientRect();
    const w = p.m[0].length * cs;
    const h = p.m.length * cs;
    const left = e.clientX - w / 2;
    const top = e.clientY - h - 36;
    if (ghost) {
      ghost.style.left = `${left}px`;
      ghost.style.top = `${top}px`;
    }
    return [Math.round((top - br.top) / cs), Math.round((left - br.left) / cs)] as const;
  }

  function moveDrag(e: PointerEvent) {
    if (drag === null || !ghost || !pieces[drag]) return;
    const [r, c] = targetOf(e);
    const kids = [...board.children];
    kids.forEach((d) => d.classList.remove("pv"));
    const p = pieces[drag]!;
    if (fits(p, r, c)) {
      p.m.forEach((row, y) =>
        row.forEach((v, x) => {
          if (v) kids[(r + y) * 8 + c + x]?.classList.add("pv");
        }),
      );
    }
  }

  window.addEventListener("pointermove", (e) => moveDrag(e), { signal: ac.signal });
  window.addEventListener(
    "pointerup",
    async (e) => {
      if (drag === null || !ghost) return;
      const [r, c] = targetOf(e);
      const i = drag;
      const p = pieces[i];
      const my = gen;
      ghost.remove();
      ghost = null;
      drag = null;
      [...board.children].forEach((d) => d.classList.remove("pv"));
      if (!p || ended) return;
      if (!fits(p, r, c)) {
        api.current.sfx("bad");
        api.current.buzz(12);
        return;
      }
      let lines = 0;
      p.m.forEach((row, y) =>
        row.forEach((v, x) => {
          if (v) {
            bg[(r + y) * 8 + c + x] = p.c;
            score++;
          }
        }),
      );
      pieces[i] = null;
      api.current.sfx("place");
      api.current.buzz(8);
      const clr = new Set<number>();
      const K = [0, 1, 2, 3, 4, 5, 6, 7];
      for (let k = 0; k < 8; k++) {
        if (K.every((j) => bg[k * 8 + j])) {
          lines++;
          K.forEach((j) => clr.add(k * 8 + j));
        }
        if (K.every((j) => bg[j * 8 + k])) {
          lines++;
          K.forEach((j) => clr.add(j * 8 + k));
        }
      }
      paint();
      if (lines) {
        lock = true;
        const kids = [...board.children];
        clr.forEach((k) => kids[k]?.classList.add("fl"));
        api.current.sfx("match");
        api.current.buzz(18);
        api.current.onCoins(lines * 2);
        await sleep(320);
        if (my !== gen) return;
        clr.forEach((k) => (bg[k] = 0));
        score += lines * 10 * lines;
        lock = false;
      }
      if (pieces.every((x) => !x)) newPieces();
      api.current.onBest(score);
      paint();
      if (score >= goal) {
        finish(true);
        return;
      }
      const alive = pieces.some((q) => q && anyFit(q));
      if (!alive) finish(false);
    },
    { signal: ac.signal },
  );

  api.current.refresh = paint;
  api.current.restart = () => {
    if (!settled) {
      settled = true;
      api.current.finish(score, false);
    }
    start();
  };
  api.current.commit = () => {
    if (!settled) {
      settled = true;
      ended = true;
      api.current.finish(score, false);
    }
  };
  start();
  return () => {
    ac.abort();
    ghost?.remove();
    api.current.refresh = null;
    api.current.restart = null;
    api.current.commit = null;
  };
}
