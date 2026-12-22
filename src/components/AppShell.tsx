import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Coins,
  Gamepad2,
  Home,
  LayoutGrid,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  UserRound,
} from "lucide-react";
import { audio } from "@/game/audio";
import { mountBlock } from "@/game/block";
import { mountFruit } from "@/game/fruit";
import { isRtl, translate } from "@/game/i18n";
import { ACHIEVEMENTS, LANGS, playerLevel, useHub, type Lang } from "@/game/save";
import { mountSpace } from "@/game/space";
import { mountTiles } from "@/game/tiles";
import type { GameApi, GameId } from "@/game/types";

type Tab = "home" | "games" | "ach" | "settings";
type Screen = Tab | GameId;

const MOUNTS = {
  fruit: mountFruit,
  space: mountSpace,
  block: mountBlock,
  tile: mountTiles,
} as const;

const CARDS: { id: GameId; name: string; desc: string; img: string }[] = [
  { id: "fruit", name: "fruitName", desc: "fruitDesc", img: "/art/fruit.jpg" },
  { id: "space", name: "spaceName", desc: "spaceDesc", img: "/art/space.jpg" },
  { id: "block", name: "blockName", desc: "blockDesc", img: "/art/block.jpg" },
  { id: "tile", name: "tileName", desc: "tileDesc", img: "/art/tile.jpg" },
];

function isGame(screen: Screen): screen is GameId {
  return screen === "fruit" || screen === "space" || screen === "block" || screen === "tile";
}

export function AppShell() {
  const hub = useHub();
  const [screen, setScreen] = useState<Screen>("home");
  const [profile, setProfile] = useState(false);
  const [askReset, setAskReset] = useState(false);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState("Pilot");
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  useLayoutEffect(() => {
    useHub.getState().hydrate();
  }, []);

  useEffect(() => {
    audio.bindVisibility();
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = hub.settings.lang;
  }, [hub.settings.lang]);

  const tr = (key: string, vars?: Record<string, string | number>) => translate(hub.settings.lang, key, vars);
  const tab: Tab = isGame(screen) ? "home" : screen;
  const lvl = playerLevel(hub.xp);
  const into = hub.xp % 100;

  function buzz(ms: number) {
    if (!useHub.getState().settings.vibration) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* unsupported */
    }
  }

  function openGame(id: GameId) {
    audio.unlock();
    if (useHub.getState().settings.music) audio.setMusic(true);
    audio.play("click");
    useHub.getState().markPlayed();
    setScreen(id);
  }

  function go(next: Tab) {
    audio.play("click");
    setScreen(next);
  }

  return (
    <div className="sky" dir={isRtl(hub.settings.lang) && !isGame(screen) ? "rtl" : "ltr"}>
      {intro && (
        <div className="intro-screen">
          <div className="intro-logo"><Gamepad2 size={46} /></div>
          <h1>GAME HUB</h1>
          <p>YOUR ARCADE ADVENTURE</p>
          <div className="intro-track"><span /></div>
          <small>LOADING GAMES...</small>
        </div>
      )}
      {isGame(screen) ? (
        <GameView
          id={screen}
          title={tr(CARDS.find((c) => c.id === screen)?.name || "appName")}
          tr={tr}
          buzz={buzz}
          onBack={() => setScreen("home")}
        />
      ) : (
        <div className="app">
          <header className="topbar">
            <div className="brand">
              <span className="brand-mark" aria-hidden="true">
                <Gamepad2 size={22} />
              </span>
              <div>
                <h1>{tr("appName")}</h1>
                <p>
                  {tr("playerLevel")} {lvl}
                </p>
              </div>
            </div>
            <div className="top-actions">
              <div className="chip" aria-label={tr("coins")}>
                <Coins size={16} />
                {hub.coins}
              </div>
              <button className="iconbtn" type="button" aria-label={tr("profile")} onClick={() => {
                setDraft(hub.name);
                setProfile(true);
                audio.play("click");
              }}>
                <UserRound size={20} />
              </button>
              <button className="iconbtn" type="button" aria-label={tr("settings")} onClick={() => go("settings")}>
                <Settings size={20} />
              </button>
            </div>
          </header>

          {screen === "home" && (
            <>
              <section className="hero">
                <img src="/art/hero.jpg" alt={tr("spaceName")} />
                <div className="hero-copy">
                  <div className="kicker">
                    {tr("featured")} · {tr("spaceName")}
                  </div>
                  <h2>{tr("ready")}</h2>
                  <p>{tr("welcome")}</p>
                  <button id="play-now" className="btn btn-primary" type="button" onClick={() => openGame("space")}>
                    <Play size={18} style={{ verticalAlign: "-3px", marginInlineEnd: 6 }} />
                    {tr("playNow")}
                  </button>
                </div>
              </section>
              <div className="section-title">
                <h3>{tr("allGames")}</h3>
                <span>{tr("tagline")}</span>
              </div>
              <CardList tr={tr} best={hub.best} level={hub.level} onPlay={openGame} showBest={false} />
            </>
          )}

          {screen === "games" && (
            <>
              <div className="section-title">
                <h3>{tr("games")}</h3>
                <span>{tr("highScore")}</span>
              </div>
              <CardList tr={tr} best={hub.best} level={hub.level} onPlay={openGame} showBest />
            </>
          )}

          {screen === "ach" && (
            <>
              <div className="section-title">
                <h3>{tr("achievements")}</h3>
                <span>
                  {hub.achievements.length}/{ACHIEVEMENTS.length}
                </span>
              </div>
              <p className="lead">{tr("yourProgress")}</p>
              {ACHIEVEMENTS.map((a) => {
                const on = hub.achievements.includes(a.id);
                return (
                  <article key={a.id} className={on ? "ach" : "ach lock"}>
                    <div className="mark">{on ? "✓" : "–"}</div>
                    <div>
                      <h3>{tr(a.title)}</h3>
                      <p>
                        {tr(a.desc)} · {on ? tr("achUnlocked") : tr("achLocked")}
                      </p>
                    </div>
                  </article>
                );
              })}
            </>
          )}

          {screen === "settings" && (
            <>
              <div className="section-title">
                <h3>{tr("settings")}</h3>
              </div>
              <label className="field">
                {tr("language")}
                <select
                  id="lang-select"
                  value={hub.settings.lang}
                  onChange={(e) => {
                    audio.play("click");
                    hub.setSetting("lang", e.target.value as Lang);
                  }}
                >
                  {LANGS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Toggle
                label={tr("music")}
                on={hub.settings.music}
                onLabel={tr("on")}
                offLabel={tr("off")}
                onClick={() => {
                  const next = !hub.settings.music;
                  audio.unlock();
                  audio.setMusic(next);
                  audio.play("click");
                  hub.setSetting("music", next);
                }}
              />
              <Toggle
                label={tr("sound")}
                on={hub.settings.sfx}
                onLabel={tr("on")}
                offLabel={tr("off")}
                onClick={() => {
                  const next = !hub.settings.sfx;
                  audio.setSfx(next);
                  hub.setSetting("sfx", next);
                  if (next) audio.play("click");
                }}
              />
              <Toggle
                label={tr("vibration")}
                on={hub.settings.vibration}
                onLabel={tr("on")}
                offLabel={tr("off")}
                onClick={() => {
                  audio.play("click");
                  const next = !hub.settings.vibration;
                  hub.setSetting("vibration", next);
                  if (next) navigator.vibrate?.(12);
                }}
              />
              <div className="danger">
                <h3>{tr("dangerZone")}</h3>
                <button className="btn btn-ghost" type="button" onClick={() => setAskReset(true)}>
                  {tr("reset")}
                </button>
                {note && <p className="note">{note}</p>}
              </div>
              <h3>{tr("about")}</h3>
              <p className="about">{tr("aboutBody")}</p>
              <p className="about">{tr("localOnly")}</p>
            </>
          )}

          <nav className="nav" aria-label={tr("home")}>
            <NavButton icon={<Home size={18} />} label={tr("home")} on={tab === "home"} onClick={() => go("home")} />
            <NavButton icon={<LayoutGrid size={18} />} label={tr("games")} on={tab === "games"} onClick={() => go("games")} />
            <NavButton icon={<Trophy size={18} />} label={tr("achievements")} on={tab === "ach"} onClick={() => go("ach")} />
            <NavButton icon={<Settings size={18} />} label={tr("settings")} on={tab === "settings"} onClick={() => go("settings")} />
          </nav>
          <footer style={{ textAlign: "center", padding: "14px 8px 24px", fontSize: 12 }}>
            <a href="/about">About</a>{" · "}
            <a href="/contact">Contact</a>{" · "}
            <a href="/privacy">Privacy Policy</a>
          </footer>
        </div>
      )}

      {profile && (
        <div className="sheet" role="presentation" onClick={() => setProfile(false)}>
          <div className="sheet-card" role="dialog" aria-label={tr("profile")} onClick={(e) => e.stopPropagation()}>
            <div className="avatar">{(hub.name || "P").slice(0, 1).toUpperCase()}</div>
            <h2>{hub.name}</h2>
            <p className="lead">
              {tr("playerLevel")} {lvl} · {into} {tr("xpWord")}
            </p>
            <div className="xp" aria-hidden="true">
              <i style={{ width: `${into}%` }} />
            </div>
            <p className="lead">{tr("nextLevelIn", { n: 100 - into })}</p>
            <div className="stats">
              <div className="stat">
                <span>{tr("coins")}</span>
                <b>{hub.coins}</b>
              </div>
              <div className="stat">
                <span>{tr("totalScore")}</span>
                <b>{hub.totalScore}</b>
              </div>
              <div className="stat">
                <span>{tr("gamesPlayed")}</span>
                <b>{hub.gamesPlayed}</b>
              </div>
              <div className="stat">
                <span>{tr("stars")}</span>
                <b>{hub.starsTotal}</b>
              </div>
            </div>
            <label className="field">
              {tr("name")}
              <input value={draft} maxLength={16} onChange={(e) => setDraft(e.target.value)} />
            </label>
            <div className="actions">
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  hub.setName(draft);
                  audio.play("click");
                  setProfile(false);
                }}
              >
                {tr("saveName")}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setProfile(false)}>
                {tr("close")}
              </button>
            </div>
            <p className="about">{tr("localOnly")}</p>
          </div>
        </div>
      )}

      {askReset && (
        <div className="sheet" role="presentation">
          <div className="sheet-card" role="dialog" aria-label={tr("reset")}>
            <h2>{tr("reset")}</h2>
            <p className="about">{tr("resetAsk")}</p>
            <div className="actions">
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  hub.resetProgress();
                  setAskReset(false);
                  setNote(tr("resetDone"));
                  audio.play("click");
                }}
              >
                {tr("confirm")}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setAskReset(false)}>
                {tr("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CardList({
  tr,
  best,
  level,
  onPlay,
  showBest,
}: {
  tr: (k: string) => string;
  best: Record<GameId, number>;
  level: Record<GameId, number>;
  onPlay: (id: GameId) => void;
  showBest: boolean;
}) {
  return (
    <div className="cards">
      {CARDS.map((c) => (
        <article key={c.id} className="card" id={`card-${c.id}`}>
          <img src={c.img} alt={tr(c.name)} />
          <div>
            <h3>{tr(c.name)}</h3>
            <p>{tr(c.desc)}</p>
            {showBest && (
              <div className="meta">
                {tr("level")} {level[c.id]} · {tr("best")} {best[c.id]}
              </div>
            )}
            <button className="btn btn-primary card-play" type="button" onClick={() => onPlay(c.id)}>
              {tr("play")}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function NavButton({
  icon,
  label,
  on,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={on ? "on" : ""} aria-current={on ? "page" : undefined} onClick={onClick}>
      {icon}
      {label}
    </button>
  );
}

function Toggle({
  label,
  on,
  onLabel,
  offLabel,
  onClick,
}: {
  label: string;
  on: boolean;
  onLabel: string;
  offLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="row">
      <div>
        <strong>{label}</strong>
        <p>{on ? onLabel : offLabel}</p>
      </div>
      <button type="button" className={on ? "switch on" : "switch"} role="switch" aria-checked={on} aria-label={label} onClick={onClick}>
        <i />
      </button>
    </div>
  );
}

function GameView({
  id,
  title,
  tr,
  buzz,
  onBack,
}: {
  id: GameId;
  title: string;
  tr: (k: string, vars?: Record<string, string | number>) => string;
  buzz: (ms: number) => void;
  onBack: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<GameApi>({
    t: tr,
    sfx: (n) => audio.play(n),
    buzz,
    paused: () => false,
    getLevel: () => 1,
    getBest: () => 0,
    onBest: () => {},
    finish: () => {},
    onCoins: () => {},
    onStars: () => {},
    refresh: null,
    restart: null,
    commit: null,
  });
  const [paused, setPaused] = useState(false);
  const lang = useHub((s) => s.settings.lang);

  api.current.t = (key, vars) => translate(useHub.getState().settings.lang, key, vars);
  api.current.sfx = (n) => audio.play(n);
  api.current.buzz = buzz;
  api.current.paused = () => paused;
  api.current.getLevel = () => useHub.getState().level[id];
  api.current.getBest = () => useHub.getState().best[id];
  api.current.onBest = (score) => useHub.getState().pokeBest(id, score);
  api.current.finish = (score, cleared) => useHub.getState().finishRun(id, score, cleared);
  api.current.onCoins = (n) => useHub.getState().addCoins(n);
  api.current.onStars = (n) => useHub.getState().noteStars(n);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const stop = MOUNTS[id](node, api);
    return () => stop();
  }, [id]);

  useEffect(() => {
    api.current.refresh?.();
  }, [lang, paused, id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyP" && e.key !== "p" && e.key !== "P") return;
      e.preventDefault();
      setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section className="game-screen" dir="ltr">
      <header className="game-bar">
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            audio.play("click");
            api.current.commit?.();
            onBack();
          }}
        >
          {tr("back")}
        </button>
        <h2>{title}</h2>
        <button
          className="iconbtn"
          type="button"
          aria-label={paused ? tr("resume") : tr("pause")}
          onClick={() => {
            audio.play("click");
            setPaused((p) => !p);
          }}
        >
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
        <button
          className="iconbtn"
          type="button"
          aria-label={tr("restart")}
          onClick={() => {
            audio.play("click");
            setPaused(false);
            api.current.restart?.();
          }}
        >
          <RotateCcw size={18} />
        </button>
      </header>
      <div className="game-host" ref={host} />
      {paused && (
        <div className="pause-layer">
          <h2>{tr("paused")}</h2>
          <p className="about">{tr("keysHelp")}</p>
          <button className="btn btn-primary" type="button" onClick={() => setPaused(false)}>
            {tr("resume")}
          </button>
        </div>
      )}
    </section>
  );
}
