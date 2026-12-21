import { clearModal, showModal } from "./modal";
import type { GameHandle } from "./types";

const N = 8;
const FR = ["🍓", "🍋", "🍇", "🍏", "🍊", "🍒"];

type Cell = { t: number; r: number; c: number; el: HTMLDivElement };

export function mountFruit(root: HTMLElement, api: GameHandle) {
  root.className = "game-root";
  root.replaceChildren();
  const hud = document.createElement("div");
  hud.className = "ghud";
  hud.innerHTML =
    '<div><span data-k="level"></span><b data-f="lv"></b></div><div><span data-k="moves"></span><b data-f="mv"></b></div><div><span data-k="score"></span><b data-f="sc"></b></div>';
  const goal = document.createElement("div");
  goal.className = "goal-line";
  const board = document.createElement("div");
  board.className = "board";
  const bd = document.createElement("div");
  bd.className = "bd";
  const combo = document.createElement("div");
  combo.className = "combo";
  board.append(bd, combo);
  const hint = document.createElement("p");
  hint.className = "hint";
  root.append(hud, goal, board, hint);

  let gen = 0;
  let cells: (Cell | null)[][] = [];
  let busy = false;
  let moves = 0;
  let score = 0;
  let need = 0;
  let got = 0;
  let types = 5;
  let settled = false;
  let ended = false;
  let runLevel = 1;
  const ac = new AbortController();
  let down: { o: Cell; x: number; y: number } | null = null;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const rnd = () => Math.floor(Math.random() * types);
  const at = (i: number) => cells[(i / N) | 0][i % N];

  function place(o: Cell, r: number, c: number) {
    o.r = r;
    o.c = c;
    o.el.style.transform = `translate(${c * 100}%,${r * 100}%)`;
  }

  function mk(r: number, c: number, t: number, from?: number) {
    const el = document.createElement("div");
    el.className = "gem";
    const face = document.createElement("span");
    face.className = "face";
    face.textContent = FR[t];
    el.append(face);
    const o: Cell = { t, r, c, el };
    el.style.transform = `translate(${c * 100}%,${(from ?? r) * 100}%)`;
    bd.append(el);
    if (from != null) {
      el.style.transition = "none";
      void el.offsetWidth;
      el.style.transition = "";
      place(o, r, c);
    }
    return o;
  }

  function runs() {
    const R: number[][] = [];
    for (let r = 0; r < N; r++) {
      let c = 0;
      while (c < N) {
        const o = cells[r][c];
        if (!o) {
          c++;
          continue;
        }
        let k = c;
        while (k + 1 < N && cells[r][k + 1] && cells[r][k + 1]!.t === o.t) k++;
        if (k - c >= 2) R.push(Array.from({ length: k - c + 1 }, (_, x) => r * N + c + x));
        c = k + 1;
      }
    }
    for (let c = 0; c < N; c++) {
      let r = 0;
      while (r < N) {
        const o = cells[r][c];
        if (!o) {
          r++;
          continue;
        }
        let k = r;
        while (k + 1 < N && cells[k + 1][c] && cells[k + 1][c]!.t === o.t) k++;
        if (k - r >= 2) R.push(Array.from({ length: k - r + 1 }, (_, x) => (r + x) * N + c));
        r = k + 1;
      }
    }
    return R;
  }

  function swap(a: Cell, b: Cell) {
    const ra = a.r;
    const ca = a.c;
    const rb = b.r;
    const cb = b.c;
    cells[rb][cb] = a;
    cells[ra][ca] = b;
    place(a, rb, cb);
    place(b, ra, ca);
  }

  function hasMove() {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const a = cells[r][c];
        if (!a) continue;
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
        ] as const) {
          if (r + dr >= N || c + dc >= N) continue;
          const b = cells[r + dr][c + dc];
          if (!b) continue;
          cells[r][c] = b;
          cells[r + dr][c + dc] = a;
          const ok = runs().length > 0;
          cells[r][c] = a;
          cells[r + dr][c + dc] = b;
          if (ok) return true;
        }
      }
    }
    return false;
  }

  function shuffle() {
    for (let n = 0; n < 40; n++) {
      cells.flat().forEach((o) => {
        if (!o) return;
        o.t = rnd();
        const face = o.el.firstChild as HTMLElement;
        face.textContent = FR[o.t];
      });
      if (!runs().length && hasMove()) return;
    }
  }

  function paint() {
    const t = api.current.t;
    hud.querySelectorAll<HTMLElement>("[data-k]").forEach((n) => {
      n.textContent = t(n.dataset.k || "");
    });
    hud.querySelector("[data-f='lv']")!.textContent = String(runLevel);
    hud.querySelector("[data-f='mv']")!.textContent = String(moves);
    hud.querySelector("[data-f='sc']")!.textContent = String(score);
    goal.textContent = t("fruitGoal", { got: Math.min(got, need), need });
    hint.textContent = t("hintFruit");
  }

  async function clearSet(set: Set<number>, my: number) {
    set.forEach((i) => {
      const o = at(i);
      if (!o) return;
      got++;
      score += 10;
      o.el.classList.add("pop");
      cells[(i / N) | 0][i % N] = null;
      setTimeout(() => o.el.remove(), 260);
    });
    api.current.onCoins(1);
    api.current.onBest(score);
    paint();
    await sleep(260);
    if (my !== gen) return false;
    for (let c = 0; c < N; c++) {
      let w = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        const o = cells[r][c];
        if (o) {
          if (w !== r) {
            cells[w][c] = o;
            cells[r][c] = null;
            place(o, w, c);
          }
          w--;
        }
      }
      for (let r = w; r >= 0; r--) cells[r][c] = mk(r, c, rnd(), r - w - 1);
    }
    await sleep(280);
    return my === gen;
  }

  async function resolve(my: number) {
    let chain = 0;
    while (true) {
      const R = runs();
      if (!R.length) break;
      chain++;
      const set = new Set<number>();
      R.forEach((a) => a.forEach((i) => set.add(i)));
      api.current.sfx(chain > 1 ? "combo" : "match");
      api.current.buzz(chain > 1 ? 16 : 8);
      if (chain > 1) {
        combo.textContent = api.current.t("combo", { n: chain });
        combo.classList.add("on");
        setTimeout(() => combo.classList.remove("on"), 700);
      }
      if (!(await clearSet(set, my))) return false;
    }
    return true;
  }

  function finish(cleared: boolean) {
    if (settled) return;
    settled = true;
    ended = true;
    busy = true;
    api.current.finish(score, cleared);
    api.current.sfx(cleared ? "win" : "over");
    const t = api.current.t;
    showModal(
      root,
      cleared ? t("cleared") : t("gameOver"),
      cleared ? t("levelClearBody", { score }) : `${t("movesOut")} ${t("goalMiss")} ${t("overBody", { score })}`,
      cleared ? t("next") : t("retry"),
      () => start(),
    );
  }

  async function trySwap(a: Cell, b: Cell) {
    const my = gen;
    busy = true;
    bd.querySelectorAll(".sel").forEach((n) => n.classList.remove("sel"));
    swap(a, b);
    api.current.sfx("swap");
    await sleep(240);
    if (my !== gen) return;
    if (!runs().length) {
      swap(a, b);
      api.current.sfx("bad");
      await sleep(220);
      busy = false;
      return;
    }
    moves--;
    paint();
    if (!(await resolve(my))) return;
    if (got >= need) {
      finish(true);
      return;
    }
    if (moves <= 0) {
      finish(false);
      return;
    }
    if (!hasMove()) shuffle();
    busy = false;
  }

  function pick(o: Cell) {
    if (busy || ended || api.current.paused()) return;
    const sel = bd.querySelector(".sel") as HTMLDivElement | null;
    const prev = sel ? cells.flat().find((c) => c?.el === sel) : null;
    if (!prev) {
      o.el.classList.add("sel");
      api.current.sfx("click");
      return;
    }
    prev.el.classList.remove("sel");
    if (prev === o) return;
    if (Math.abs(prev.r - o.r) + Math.abs(prev.c - o.c) === 1) void trySwap(prev, o);
    else o.el.classList.add("sel");
  }

  function start() {
    gen++;
    clearModal(root);
    bd.replaceChildren();
    busy = false;
    ended = false;
    settled = false;
    runLevel = api.current.getLevel();
    const L = runLevel;
    types = L < 3 ? 4 : L < 8 ? 5 : 6;
    need = 26 + L * 6;
    moves = Math.max(14, 24 - (L >> 1));
    got = 0;
    score = 0;
    cells = Array.from({ length: N }, () => Array<Cell | null>(N).fill(null));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        let t = rnd();
        let guard = 0;
        while (
          guard++ < 12 &&
          ((c > 1 && cells[r][c - 1]?.t === t && cells[r][c - 2]?.t === t) ||
            (r > 1 && cells[r - 1][c]?.t === t && cells[r - 2][c]?.t === t))
        ) {
          t = rnd();
        }
        cells[r][c] = mk(r, c, t);
      }
    }
    if (!hasMove()) shuffle();
    paint();
  }

  bd.addEventListener("pointerdown", (e) => {
    const t = (e.target as HTMLElement).closest(".gem") as HTMLDivElement | null;
    const o = cells.flat().find((c) => c?.el === t);
    if (!o) return;
    down = { o, x: e.clientX, y: e.clientY };
  });
  window.addEventListener(
    "pointerup",
    (e) => {
      if (!down) return;
      const { o, x, y } = down;
      down = null;
      if (busy || ended || api.current.paused()) return;
      const dx = e.clientX - x;
      const dy = e.clientY - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) {
        pick(o);
        return;
      }
      const h = Math.abs(dx) > Math.abs(dy);
      const r = o.r + (h ? 0 : Math.sign(dy));
      const c = o.c + (h ? Math.sign(dx) : 0);
      if (r >= 0 && r < N && c >= 0 && c < N && cells[r][c]) void trySwap(o, cells[r][c]!);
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
    gen++;
    ac.abort();
    api.current.refresh = null;
    api.current.restart = null;
    api.current.commit = null;
  };
}
