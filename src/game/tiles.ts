import { clearModal, showModal } from "./modal";
import type { GameHandle } from "./types";

const ICONS = ["🍎", "🍌", "🍇", "🐱", "🐶", "⭐", "🌸", "🚗", "🎈", "🐟", "🍕"];

type Tile = { k: number; x: number; y: number; e: string; gone: boolean; b: HTMLButtonElement | null };

export function mountTiles(root: HTMLElement, api: GameHandle) {
  root.className = "game-root";
  root.replaceChildren();
  const hud = document.createElement("div");
  hud.className = "ghud";
  const board = document.createElement("div");
  board.className = "tl";
  const trayEl = document.createElement("div");
  trayEl.className = "tray";
  const hint = document.createElement("p");
  hint.className = "hint";
  root.append(hud, board, trayEl, hint);

  let tiles: Tile[] = [];
  let tray: string[] = [];
  let lock = false;
  let gen = 0;
  let settled = false;
  let runLevel = 1;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const blocked = (o: Tile) =>
    tiles.some((q) => !q.gone && q.k > o.k && Math.abs(q.x - o.x) < 1 && Math.abs(q.y - o.y) < 1);

  function paint() {
    const t = api.current.t;
    const left = tiles.filter((o) => !o.gone).length;
    hud.innerHTML = "";
    for (const [k, v] of [
      [t("level"), String(runLevel)],
      [t("pairsLeft"), String(left)],
      [t("best"), String(api.current.getBest())],
    ] as const) {
      const d = document.createElement("div");
      const s = document.createElement("span");
      s.textContent = k;
      const b = document.createElement("b");
      b.textContent = v;
      d.append(s, b);
      hud.append(d);
    }
    hint.textContent = t("hintTile");
    trayEl.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const d = document.createElement("b");
      d.textContent = tray[i] || "";
      trayEl.append(d);
    }
    tiles.forEach((o) => o.b?.classList.toggle("covered", !o.gone && blocked(o)));
  }

  function finish(cleared: boolean, score: number) {
    if (settled) return;
    settled = true;
    lock = true;
    api.current.finish(score, cleared);
    api.current.sfx(cleared ? "win" : "over");
    const t = api.current.t;
    showModal(
      root,
      cleared ? t("cleared") : t("gameOver"),
      cleared ? t("levelClearBody", { score }) : `${t("trayFull")} ${t("overBody", { score })}`,
      cleared ? t("next") : t("retry"),
      () => start(),
    );
  }

  function scoreNow() {
    return tiles.filter((o) => o.gone).length * 5;
  }

  async function tap(i: number) {
    const o = tiles[i];
    if (!o || lock || o.gone || settled) return;
    if (api.current.paused()) return;
    if (blocked(o)) {
      api.current.sfx("bad");
      api.current.buzz(10);
      hint.textContent = api.current.t("covered");
      return;
    }
    const my = gen;
    o.gone = true;
    o.b?.classList.add("gone");
    tray.push(o.e);
    api.current.sfx("tile");
    api.current.buzz(6);
    paint();
    const icon = o.e;
    if (tray.filter((x) => x === icon).length >= 2) {
      lock = true;
      await sleep(260);
      if (my !== gen) return;
      for (let k = 0; k < 2; k++) tray.splice(tray.lastIndexOf(icon), 1);
      api.current.sfx("match");
      api.current.onCoins(1);
      api.current.onBest(scoreNow());
      lock = false;
      paint();
    }
    const score = scoreNow();
    if (tiles.every((q) => q.gone) && tray.length === 0) finish(true, score + 40);
    else if (tray.length >= 7) finish(false, score);
  }

  function start() {
    gen++;
    clearModal(root);
    lock = false;
    settled = false;
    tray = [];
    runLevel = api.current.getLevel();
    const L = runLevel;
    const a = L < 3 ? 4 : L < 5 ? 5 : 6;
    const lay = L < 2 ? 1 : L < 4 ? 2 : L < 7 ? 3 : 4;
    const kinds = Math.min(L + 3, ICONS.length);
    const pos: { k: number; x: number; y: number }[] = [];
    for (let k = 0; k < lay; k++) {
      for (let i = 0; i < a - k; i++) for (let j = 0; j < a - k; j++) pos.push({ k, x: i + 0.5 * k, y: j + 0.5 * k });
    }
    if (pos.length % 2) pos.splice(Math.floor(Math.random() * pos.length), 1);
    const bag: string[] = [];
    for (let p = 0; p < pos.length / 2; p++) bag.push(ICONS[p % kinds], ICONS[p % kinds]);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    board.replaceChildren();
    const sz = 100 / a;
    tiles = pos.map((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = bag[i];
      b.style.left = `${p.x * sz}%`;
      b.style.top = `${p.y * sz}%`;
      b.style.width = `${sz}%`;
      b.style.height = `${sz}%`;
      b.style.zIndex = String(p.k + 1);
      const tile: Tile = { ...p, e: bag[i], gone: false, b };
      b.addEventListener("click", () => void tap(i));
      board.append(b);
      return tile;
    });
    paint();
  }

  api.current.refresh = paint;
  api.current.restart = () => {
    if (!settled) {
      settled = true;
      api.current.finish(scoreNow(), false);
    }
    start();
  };
  api.current.commit = () => {
    if (!settled) {
      settled = true;
      api.current.finish(scoreNow(), false);
    }
  };
  start();
  return () => {
    gen++;
    api.current.refresh = null;
    api.current.restart = null;
    api.current.commit = null;
  };
}
