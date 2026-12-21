import { clearModal, showModal } from "./modal";
import type { GameHandle } from "./types";

type Kind = "meteor" | "coin" | "star";
type Ent = { alive: boolean; kind: Kind; lane: number; z: number; spin: number };
type Floater = { x: number; y: number; text: string; life: number };

const PLAYER_Z = 0.78;
const JUMP = 0.58;

export function mountSpace(root: HTMLElement, api: GameHandle) {
  root.className = "game-root space-root";
  root.replaceChildren();

  const hud = document.createElement("div");
  hud.className = "ghud";
  const canvas = document.createElement("canvas");
  canvas.className = "space-canvas";
  canvas.setAttribute("aria-label", "Space Runner");
  const controls = document.createElement("div");
  controls.className = "space-controls";
  const mkBtn = (id: string, labelKey: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.className = "btn btn-pad";
    b.dataset.k = labelKey;
    b.textContent = labelKey;
    return b;
  };
  const leftBtn = mkBtn("btn-left", "left");
  const jumpBtn = mkBtn("btn-jump", "jump");
  const rightBtn = mkBtn("btn-right", "right");
  controls.append(leftBtn, jumpBtn, rightBtn);
  const hint = document.createElement("p");
  hint.className = "hint";
  root.append(hud, canvas, controls, hint);

  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const keys = new Set<string>();
  const hold = { left: false, right: false, jump: false };
  let prevLeft = false;
  let prevRight = false;
  let prevJump = false;
  let lane = 1;
  let display = 1;
  let air = 0;
  let lives = 3;
  let score = 0;
  let bonus = 0;
  let dist = 0;
  let goal = 100;
  let speed = 0.24;
  let runLevel = 1;
  let starsRun = 0;
  let spawnIn = 0.25;
  let invuln = 0;
  let shake = 0;
  let settled = false;
  let ended = false;
  let shown = "";
  let lastBest = 0;
  let W = 360;
  let H = 480;
  const ents: Ent[] = [];
  const stars: { x: number; y: number; z: number; s: number }[] = [];
  const floaters: Floater[] = [];
  for (let i = 0; i < 48; i++) {
    stars.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 1.4, s: Math.random() });
  }
  for (let i = 0; i < 24; i++) ents.push({ alive: false, kind: "meteor", lane: 0, z: 0, spin: 0 });

  const ac = new AbortController();
  let raf = 0;
  let last = performance.now();

  function resize() {
    if (!ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 2 || h < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = w;
    H = h;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function project(laneIndex: number, z: number) {
    const y = 28 + z * (H - 70);
    const spread = W * (0.1 + z * 0.26);
    const x = W / 2 + (laneIndex - 1) * spread;
    const scale = 0.35 + z * 0.85;
    return { x, y, scale };
  }

  function spawn(kind: Kind, laneIndex: number) {
    const e = ents.find((n) => !n.alive) ?? ents[0];
    e.alive = true;
    e.kind = kind;
    e.lane = laneIndex;
    e.z = -0.02;
    e.spin = Math.random() * Math.PI;
    if (e !== ents.find((n) => n === e)) ents.push({ ...e });
  }

  function wave() {
    const lanes = [0, 1, 2];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }
    const two = runLevel >= 3 && Math.random() < Math.min(0.55, 0.22 + runLevel * 0.04);
    const meteors = lanes.slice(0, two ? 2 : 1);
    meteors.forEach((ln) => spawn("meteor", ln));
    lanes.forEach((ln) => {
      if (meteors.includes(ln)) {
        if (Math.random() < 0.18) spawn(Math.random() < 0.35 ? "star" : "coin", ln);
      } else if (Math.random() < 0.62) spawn(Math.random() < 0.22 ? "star" : "coin", ln);
    });
  }

  function paintHud() {
    const t = api.current.t;
    const text = `${runLevel}|${score}|${goal}|${lives}|${starsRun}`;
    if (text === shown) return;
    shown = text;
    hud.replaceChildren();
    for (const [k, v] of [
      [t("level"), String(runLevel)],
      [t("goal"), `${score}/${goal}`],
      [t("lives"), String(lives)],
      [t("stars"), String(starsRun)],
    ] as const) {
      const d = document.createElement("div");
      const s = document.createElement("span");
      s.textContent = k;
      const b = document.createElement("b");
      b.textContent = v;
      d.append(s, b);
      hud.append(d);
    }
    hint.textContent = t("hintSpace");
    controls.querySelectorAll<HTMLButtonElement>("[data-k]").forEach((b) => {
      b.textContent = t(b.dataset.k || "");
    });
  }

  function finish(cleared: boolean) {
    if (settled) return;
    settled = true;
    ended = true;
    api.current.onBest(score);
    api.current.finish(score, cleared);
    api.current.sfx(cleared ? "win" : "over");
    const t = api.current.t;
    showModal(
      root,
      cleared ? t("cleared") : t("gameOver"),
      cleared ? t("levelClearBody", { score }) : t("overBody", { score }),
      cleared ? t("next") : t("retry"),
      () => reset(),
    );
  }

  function reset() {
    clearModal(root);
    runLevel = api.current.getLevel();
    lane = 1;
    display = 1;
    air = 0;
    lives = 3;
    score = 0;
    bonus = 0;
    dist = 0;
    starsRun = 0;
    goal = 80 + (runLevel - 1) * 45;
    speed = Math.min(0.5, 0.22 + (runLevel - 1) * 0.03);
    spawnIn = 0.35;
    invuln = 0;
    shake = 0;
    settled = false;
    ended = false;
    shown = "";
    lastBest = 0;
    prevLeft = prevRight = prevJump = false;
    hold.left = hold.right = hold.jump = false;
    ents.forEach((e) => (e.alive = false));
    floaters.length = 0;
    paintHud();
  }

  function nudge(dir: -1 | 1) {
    if (ended || api.current.paused()) return;
    lane = Math.max(0, Math.min(2, lane + dir));
  }

  function tryJump() {
    if (ended || api.current.paused() || air > 0) return;
    air = JUMP;
    api.current.sfx("jump");
    api.current.buzz(8);
  }

  function step(dt: number) {
    const left = keys.has("ArrowLeft") || keys.has("KeyA") || hold.left;
    const right = keys.has("ArrowRight") || keys.has("KeyD") || hold.right;
    const jump = keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW") || hold.jump;
    if (left && !right && !prevLeft) nudge(-1);
    if (right && !left && !prevRight) nudge(1);
    if (jump && !prevJump) tryJump();
    prevLeft = left;
    prevRight = right;
    prevJump = jump;

    display += (lane - display) * Math.min(1, dt * 12);
    if (air > 0) air -= dt;
    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake -= dt;

    speed = Math.min(0.52, speed + dt * 0.004);
    dist += speed * dt * 18;
    score = Math.floor(dist) + bonus;

    spawnIn -= dt;
    if (spawnIn <= 0) {
      const crowded = ents.some((e) => e.alive && e.z < 0.2);
      if (!crowded) wave();
      spawnIn = Math.max(0.62, 1.28 - runLevel * 0.05);
    }

    for (const e of ents) {
      if (!e.alive) continue;
      const z0 = e.z;
      e.z += speed * dt;
      e.spin += dt * 2.2;
      if (z0 < PLAYER_Z && e.z >= PLAYER_Z && e.lane === lane) {
        if (e.kind === "meteor") {
          if (air > 0.04 || invuln > 0) {
            if (air > 0.04 && invuln <= 0) {
              bonus += 8;
              api.current.sfx("dodge");
              const p = project(lane, PLAYER_Z);
              floaters.push({ x: p.x, y: p.y - 40, text: api.current.t("dodge"), life: 0.7 });
            }
          } else {
            lives--;
            invuln = 1.15;
            shake = 0.35;
            api.current.sfx("hit");
            api.current.buzz(28);
            if (lives <= 0) {
              e.alive = false;
              finish(false);
              return;
            }
          }
        } else if (e.kind === "coin") {
          bonus += 15;
          api.current.onCoins(1);
          api.current.sfx("coin");
        } else {
          bonus += 30;
          starsRun++;
          api.current.onStars(starsRun);
          api.current.sfx("star");
          api.current.buzz(10);
        }
        e.alive = false;
        continue;
      }
      if (e.z > 1.08) e.alive = false;
    }

    for (let i = floaters.length - 1; i >= 0; i--) {
      floaters[i].life -= dt;
      floaters[i].y -= dt * 30;
      if (floaters[i].life <= 0) floaters.splice(i, 1);
    }
    for (const s of stars) {
      s.y += dt * s.z * 0.15;
      if (s.y > 1) s.y = 0;
    }

    if (!settled && score >= goal) finish(true);
    const now = performance.now();
    if (score > lastBest && now - lastBestAt > 1000) {
      api.current.onBest(score);
      lastBest = score;
      lastBestAt = now;
    }
    paintHud();
  }

  let lastBestAt = 0;

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#140b2e");
    g.addColorStop(0.45, "#0c1733");
    g.addColorStop(1, "#071018");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (const s of stars) {
      ctx.globalAlpha = 0.35 + s.s * 0.65;
      ctx.fillStyle = s.s > 0.8 ? "#ffe7a3" : "#d7ecff";
      ctx.fillRect(s.x * W, s.y * H, s.s > 0.7 ? 2.2 : 1.3, s.s > 0.7 ? 2.2 : 1.3);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 3; i++) {
      const far = project(i, 0.02);
      const near = project(i, 1);
      ctx.beginPath();
      ctx.moveTo(far.x - 10, far.y);
      ctx.lineTo(far.x + 10, far.y);
      ctx.lineTo(near.x + 28, near.y);
      ctx.lineTo(near.x - 28, near.y);
      ctx.closePath();
      ctx.fillStyle = i === lane ? "rgba(62,224,255,0.16)" : "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.strokeStyle = "rgba(139,108,255,0.35)";
      ctx.stroke();
    }

    const drawEnts = ents.filter((e) => e.alive).sort((a, b) => a.z - b.z);
    for (const e of drawEnts) {
      const p = project(e.lane, Math.max(0, e.z));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      if (e.kind === "meteor") {
        ctx.rotate(e.spin);
        ctx.fillStyle = "#6d4a3a";
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const rad = 16 + (k % 2) * 6;
          const x = Math.cos(a) * rad;
          const y = Math.sin(a) * rad * 0.72;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#c47b4a";
        ctx.fillRect(-4, -4, 6, 5);
      } else if (e.kind === "coin") {
        ctx.fillStyle = "#ffc857";
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 12 * Math.abs(Math.sin(e.spin * 2)) * 0.35 + 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#8a5a10";
        ctx.stroke();
      } else {
        ctx.fillStyle = "#d7c6ff";
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
          const rad = k % 2 ? 6 : 16;
          const x = Math.cos(a) * rad;
          const y = Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    const ship = project(display, PLAYER_Z);
    const hop = air > 0 ? Math.sin((1 - air / JUMP) * Math.PI) * 78 : 0;
    if (!(invuln > 0 && Math.floor(invuln * 12) % 2 === 0)) {
      ctx.save();
      ctx.translate(ship.x, ship.y - hop);
      const flick = 10 + Math.random() * 8 + (air > 0 ? 12 : 0);
      ctx.fillStyle = "#ffc857";
      ctx.beginPath();
      ctx.moveTo(-7, 14);
      ctx.lineTo(0, 14 + flick);
      ctx.lineTo(7, 14);
      ctx.fill();
      ctx.fillStyle = "#3ee0ff";
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(18, 18);
      ctx.lineTo(0, 8);
      ctx.lineTo(-18, 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#8b6cff";
      ctx.beginPath();
      ctx.ellipse(0, -6, 6, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = "#fff";
      ctx.font = "700 14px Sora, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (W < 2) resize();
    if (!ended && !api.current.paused()) step(dt);
    else paintHud();
    draw();
  }

  function bindHold(btn: HTMLButtonElement, key: "left" | "right" | "jump") {
    const down = (e: PointerEvent) => {
      e.preventDefault();
      hold[key] = true;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    const up = () => {
      hold[key] = false;
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
  }
  bindHold(leftBtn, "left");
  bindHold(rightBtn, "right");
  bindHold(jumpBtn, "jump");

  let swipeX = 0;
  canvas.addEventListener("pointerdown", (e) => {
    swipeX = e.clientX;
  });
  canvas.addEventListener("pointerup", (e) => {
    const dx = e.clientX - swipeX;
    if (dx > 36) nudge(1);
    else if (dx < -36) nudge(-1);
    else tryJump();
  });

  window.addEventListener(
    "keydown",
    (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", "KeyA", "KeyD", "KeyW"].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
    },
    { signal: ac.signal },
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal: ac.signal });
  window.addEventListener("blur", () => keys.clear(), { signal: ac.signal });

  window.__controlsTest = {
    getLane: () => lane,
    getX: () => display,
    getY: () => air,
    getSpeed: () => speed,
    getLives: () => lives,
    isRunning: () => !ended && !api.current.paused(),
    setKeys: (codes: string[]) => {
      keys.clear();
      for (const c of codes) keys.add(c);
    },
  };

  api.current.refresh = () => {
    shown = "";
    paintHud();
  };
  api.current.restart = () => {
    if (!settled) {
      settled = true;
      api.current.finish(score, false);
    }
    reset();
  };
  api.current.commit = () => {
    if (!settled) {
      settled = true;
      ended = true;
      api.current.finish(score, false);
    }
  };

  reset();
  resize();
  draw();
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    ac.abort();
    if (window.__controlsTest) delete window.__controlsTest;
    api.current.refresh = null;
    api.current.restart = null;
    api.current.commit = null;
  };
}

declare global {
  interface Window {
    __controlsTest?: {
      getLane: () => number;
      getX: () => number;
      getY: () => number;
      getSpeed: () => number;
      getLives: () => number;
      isRunning: () => boolean;
      setKeys: (codes: string[]) => void;
    };
  }
}
