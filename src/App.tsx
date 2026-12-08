import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  authenticate,
  begin,
  disconnect,
  MODULUS,
  moveScore,
  random,
  RULES,
  ROLES,
  type Role,
  TUTORIAL,
  type Scenario,
  type PublicState,
} from "./engine/game";
import "./style.css";
import {
  MODES,
  DAILY_LENGTH,
  utcDay,
  dailyPuzzles,
  bestKey,
  formatTime,
  type Mode,
} from "./modes";
import catalog from "./puzzles/catalog.json";
import { Robot } from "./Robot";
import { RulesModal } from "./RulesModal";
import { RoundMap } from "./RoundMap";
import { networkLayout, selfVotePath, type BoardSize } from "./networkLayout";
const read = (key: string, fallback: any) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key: string, value: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage is optional. */
  }
};
const emptyStats = () => ({
  score: 0,
  levels: 0,
  glitches: 0,
  lost: 0,
  perfect: 0,
  streak: 0,
  bestStreak: 0,
  highest: 1,
});
const ARCADE_PRACTICE: Scenario[] = [
  {
    id: "practice-narcissus",
    seed: 1,
    difficulty: 1,
    roles: { A: "NARCISSUS", B: "GLITCH" },
    strategy: 0,
    initial: { A: "A", B: "A" },
  },
  {
    id: "practice-hunters",
    seed: 1,
    difficulty: 1,
    roles: { A: "HUNTER", B: "GLITCH", C: "HUNTER" },
    strategy: 0,
    initial: { A: "B", B: "C", C: "B" },
  },
  TUTORIAL,
];
const PRACTICE_HINTS = [
  "NARCISSUS always votes for itself. Who breaks that rule?",
  "Both HUNTERs vote for the GLITCH. Follow their votes.",
  "RIGHTY votes counterclockwise. NARCISSUS votes for itself. Find the exception.",
];
export function App() {
  const [mode, setMode] = useState<Mode>(() => {
      const requested = new URLSearchParams(location.search).get("mode");
      return MODES.find((m) => m === requested) ?? "arcade";
    }),
    [dailyDate, setDailyDate] = useState(utcDay),
    [practice, setPractice] = useState(false);
  const [screen, setScreen] = useState<"landing" | "game" | "results">(
      "landing",
    ),
    [scenario, setScenario] = useState<Scenario>(TUTORIAL),
    [state, setState] = useState<PublicState>(begin(TUTORIAL)),
    [stats, setStats] = useState(emptyStats),
    [seconds, setSeconds] = useState(120),
    [god, setGod] = useState(false),
    [consoleOpen, setConsole] = useState(false),
    [rulesOpen, setRulesOpen] = useState(false),
    [legendOpen, setLegendOpen] = useState(true),
    [locked, setLocked] = useState(false),
    [hover, setHover] = useState<string | null>(null),
    [authMessage, setAuthMessage] = useState(""),
    [copied, setCopied] = useState(false);
  const [practiceLevel, setPracticeLevel] = useState<number | null>(null);
  const [practiceOutcome, setPracticeOutcome] = useState<
    "won" | "retry" | null
  >(null);
  const [lastKill, setLastKill] = useState<{
    id: string;
    role: Role;
    message: string;
    at: number;
  } | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const training = practiceLevel !== null;
  useEffect(() => {
    if (!lastKill) return;
    const hide = setTimeout(() => setLastKill(null), 3200);
    return () => clearTimeout(hide);
  }, [lastKill]);
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("mode", mode);
    history.replaceState(null, "", url);
  }, [mode]);
  const boardRef = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState<BoardSize>({
    width: 540,
    height: 540,
    cardWidth: 104,
    cardHeight: 170,
  });
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const card = board.querySelector<HTMLElement>(".agent");
    if (!card) return;
    const measure = () => {
      const bounds = board.getBoundingClientRect(),
        agent = { width: card.offsetWidth, height: card.offsetHeight };
      if (!bounds.width) return;
      setBoardSize((previous) =>
        previous.width === bounds.width &&
        previous.height === bounds.height &&
        previous.cardWidth === agent.width &&
        previous.cardHeight === agent.height
          ? previous
          : {
              width: bounds.width,
              height: bounds.height,
              cardWidth: agent.width,
              cardHeight: agent.height,
            },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    observer.observe(card);
    return () => observer.disconnect();
  }, [screen, state.order.length]);
  const sessionRandom = useRef(random(0));
  const elapsedAtFinish = useRef(0);
  const started = useRef(0),
    ended = useRef(false),
    dailyRun = useRef<Scenario[]>([]);
  const deadline = useRef(0),
    gate = useRef(false),
    used = useRef<string[]>([]),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    runGod = useRef(false),
    statsRef = useRef(stats);
  statsRef.current = stats;
  function finish() {
    if (ended.current) return;
    if (training) {
      if (timer.current) clearTimeout(timer.current);
      setPracticeLevel(null);
      setScreen("landing");
      return;
    }
    ended.current = true;
    const elapsed = Math.floor((Date.now() - started.current) / 1000);
    elapsedAtFinish.current =
      mode === "arcade" ? Math.min(120, elapsed) : elapsed;
    if (mode !== "arcade") setSeconds(elapsed);
    gate.current = true;
    if (timer.current) clearTimeout(timer.current);
    setConsole(false);
    setRulesOpen(false);
    setScreen("results");
    const s = statsRef.current,
      key = bestKey(mode, runGod.current, dailyDate);
    if (mode === "daily") {
      if (!practice && s.levels === DAILY_LENGTH) {
        const previous = read(key, null);
        if (
          !previous ||
          s.score > previous.score ||
          (s.score === previous.score && elapsed < previous.seconds)
        )
          save(key, { score: s.score, seconds: elapsed });
      }
    } else save(key, Math.max(s.score, read(key, 0)));
    const achievements = read("achievements", []);
    if (s.levels) achievements.push("FIRST CONTAINMENT");
    if (s.levels && !s.lost) achievements.push("ZERO CASUALTIES");
    if (runGod.current) achievements.push("CRYPTOGRAPHER");
    save("achievements", [...new Set(achievements)]);
  }
  useEffect(() => {
    if (screen !== "game" || training) return;
    const interval = setInterval(() => {
      const t =
        mode === "arcade"
          ? Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
          : Math.floor((Date.now() - started.current) / 1000);
      setSeconds(t);
      if (mode === "arcade" && !t) finish();
    }, 100);
    return () => clearInterval(interval);
  }, [screen, mode, dailyDate, practice, training]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function select(level: number) {
    if (mode === "daily") return dailyRun.current[level - 1];
    if (import.meta.env.DEV && level === 1) {
      const requested = new URLSearchParams(location.search).get("scenario");
      const debugScenario = (catalog as Scenario[]).find(
        (s) => s.id === requested,
      );
      if (debugScenario) return debugScenario;
    }
    if (mode !== "arcade" && level === 1 && !read("played", false))
      return TUTORIAL;
    const bucket = Math.min(level, 7),
      recent = read("recent", []);
    const pool = (catalog as Scenario[]).filter(
      (s) => s.difficulty === bucket && !used.current.includes(s.id),
    );
    const fresh = pool.filter((s) => !recent.includes(s.id));
    const choices = fresh.length
      ? fresh
      : pool.length
        ? pool
        : (catalog as Scenario[]).filter(
            (s) => s.difficulty >= 5 && !used.current.includes(s.id),
          );
    const available = choices.length
      ? choices
      : (catalog as Scenario[]).filter((s) => s.difficulty === bucket);
    return (
      available[Math.floor(sessionRandom.current() * available.length)] ||
      TUTORIAL
    );
  }
  function load(s: Scenario) {
    used.current.push(s.id);
    save("recent", [...read("recent", []), s.id].slice(-150));
    setScenario(s);
    setState(begin(s));
    gate.current = false;
    setLocked(false);
    setHover(null);
  }
  function start() {
    if (timer.current) clearTimeout(timer.current);
    used.current = [];
    ended.current = false;
    const day = utcDay();
    setDailyDate(day);
    const attempted = read("daily-attempts", []);
    setPractice(mode === "daily" && attempted.includes(day));
    if (mode === "daily") {
      dailyRun.current = dailyPuzzles(catalog as Scenario[], day);
      save("daily-attempts", [...new Set([...attempted, day])].slice(-60));
    }
    sessionRandom.current = random(Date.now());
    runGod.current = false;
    setGod(false);
    setStats(emptyStats());
    statsRef.current = emptyStats();
    setSeconds(mode === "arcade" ? 120 : 0);
    setLastKill(null);
    setPreview(null);
    setPracticeOutcome(null);
    setPracticeLevel(mode === "arcade" ? 0 : null);
    setAuthMessage("");
    setCopied(false);
    setRulesOpen(false);
    setLegendOpen(false);
    setConsole(false);
    started.current = Date.now();
    deadline.current = Infinity;
    load(mode === "arcade" ? ARCADE_PRACTICE[0] : select(1));
    setScreen("game");
  }
  function advancePractice() {
    if (practiceLevel === null || !practiceOutcome) return;
    const next =
      practiceOutcome === "retry" ? practiceLevel : practiceLevel + 1;
    setPracticeOutcome(null);
    setLastKill(null);
    if (next < ARCADE_PRACTICE.length) {
      setPracticeLevel(next);
      load(ARCADE_PRACTICE[next]);
    } else {
      setPracticeLevel(null);
      setStats(emptyStats());
      statsRef.current = emptyStats();
      started.current = Date.now();
      deadline.current = started.current + 120000;
      setSeconds(120);
      load(select(1));
    }
  }
  function kill(id: string) {
    if (gate.current || Date.now() >= deadline.current || state.revealed[id])
      return;
    gate.current = true;
    setLocked(true);
    const role = scenario.roles[id],
      result = disconnect(scenario, state, id),
      lost = Object.values(result.state.revealed).some((r) => r !== "GLITCH"),
      won = result.outcome === "won";
    setState(result.state);
    const toast = (message: string) =>
      setLastKill({ id, role, message, at: Date.now() });
    if (training) {
      setPracticeOutcome(won ? "won" : "retry");
      toast(
        won
          ? "Practice complete."
          : "That agent followed a rule. Try this board again.",
      );
      return;
    }
    const next = {
      ...stats,
      score: stats.score + moveScore(role, won, !lost),
      glitches: stats.glitches + Number(role === "GLITCH"),
      lost: stats.lost + Number(role !== "GLITCH"),
      levels: stats.levels + Number(won),
      perfect: stats.perfect + Number(won && !lost),
      streak: lost ? 0 : won ? stats.streak + 1 : stats.streak,
      bestStreak: Math.max(
        stats.bestStreak,
        won && !lost ? stats.streak + 1 : stats.streak,
      ),
      highest: Math.max(
        stats.highest,
        Math.min(stats.levels + 1 + Number(won), 7),
      ),
    };
    setStats(next);
    statsRef.current = next;
    toast(
      won
        ? lost
          ? "Containment complete."
          : "Perfect containment."
        : role === "GLITCH"
          ? "Target eliminated."
          : "Legitimate agent lost. Protect these agents.",
    );
    if (result.outcome === "lost") {
      finish();
      return;
    }
    if (won && mode === "daily" && next.levels === DAILY_LENGTH) {
      finish();
      return;
    }
    timer.current = setTimeout(
      () => {
        if (Date.now() >= deadline.current) {
          finish();
          return;
        }
        if (won) {
          save("played", true);
          load(select(next.levels + 1));
        } else {
          gate.current = false;
          setLocked(false);
        }
      },
      won ? 750 : 260,
    );
  }
  useEffect(() => {
    if (!consoleOpen && !rulesOpen && !legendOpen && preview === null) return;
    const previous = document.activeElement as HTMLElement;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    (
      dialog?.querySelector<HTMLElement>("input") ||
      dialog?.querySelector<HTMLElement>("[data-dialog-focus]") ||
      dialog?.querySelector<HTMLElement>("button")
    )?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConsole(false);
        setRulesOpen(false);
        setLegendOpen(false);
        setPreview(null);
      }
      if (e.key === "Tab") {
        const elements = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[role="dialog"] button, [role="dialog"] input',
          ),
        );
        const first = elements[0],
          last = elements.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [consoleOpen, rulesOpen, legendOpen, preview === null]);
  const alive = state.order.filter((id) => !state.revealed[id]),
    round = state.rounds.at(-1)!,
    remaining = state.roster
      .filter((r, i, arr) => arr.indexOf(r) === i)
      .sort((a, b) => (a === "GLITCH" ? -1 : b === "GLITCH" ? 1 : 0))
      .map((role) => ({
        role,
        count:
          state.roster.filter((value) => value === role).length -
          Object.values(state.revealed).filter((value) => value === role)
            .length,
      }));
  const { points, radiusX, radiusY } = networkLayout(state.order, boardSize);
  return (
    <div className="app">
      <header>
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span className="brand-icon">⏻</span> PULL THE PLUG
        </a>
        <div className="header-actions">
          <div className="mode-toggle" role="group" aria-label="Game mode">
            {MODES.map((value) => (
              <button
                key={value}
                aria-pressed={mode === value}
                disabled={screen === "game"}
                title={
                  screen === "game" ? "End this run to change mode" : undefined
                }
                onClick={() => {
                  setMode(value);
                  setScreen("landing");
                }}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
          <button className="rules-trigger" onClick={() => setRulesOpen(true)}>
            RULES <span aria-hidden="true">?</span>
          </button>
        </div>
      </header>
      {screen === "landing" ? (
        <main className="landing">
          <div className="eyebrow">
            <span className="status-dot" /> SYSTEM COMPROMISED
          </div>
          <div className="hero-symbol">
            <span>⏻</span>
            <i />
          </div>
          <h1>
            PULL THE
            <br />
            <span>PLUG</span>
          </h1>
          <h2>
            Everyone has a rule.
            <br />
            <span>Except the glitches.</span>
          </h2>
          <p>Their identities are hidden. Their votes are not.</p>
          <p className="landing-objective">
            Find and disconnect the <strong>GLITCH</strong>. Protect legitimate
            agents.
          </p>
          <button className="start" onClick={start}>
            START CONTAINMENT <span>⏻</span>
          </button>
          <button
            className="secondary legend-trigger"
            onClick={() => setLegendOpen(true)}
          >
            ROLE LEGEND
          </button>
          <div className="landing-foot">
            <span>
              {mode === "arcade"
                ? "3 UNTIMED PRACTICE BOARDS · THEN 120 SECONDS"
                : mode === "infinite"
                  ? "NO TIME LIMIT · KEEP THE LAB ALIVE"
                  : `${utcDay()} UTC · FIVE SHARED SYSTEMS${read("daily-attempts", []).includes(utcDay()) ? " · PRACTICE" : ""}`}
            </span>
          </div>
        </main>
      ) : screen === "game" ? (
        <main className="game">
          <section className="hud">
            <div>
              <div className="eyebrow">
                {mode.toUpperCase()} /{" "}
                {training
                  ? `PRACTICE ${practiceLevel + 1} / ${ARCADE_PRACTICE.length}`
                  : mode === "daily"
                    ? `SYSTEM ${stats.levels + 1} / 5${practice ? " · PRACTICE" : ""}`
                    : `LEVEL ${String(stats.levels + 1).padStart(2, "0")}`}
              </div>
              <h1>
                Find and disconnect the{" "}
                <span className="target-word">GLITCH</span>.
              </h1>
            </div>
            <div className="hud-number">
              <label>SCORE</label>
              <strong>{String(stats.score).padStart(4, "0")}</strong>
            </div>
            <div
              className={
                "hud-number clock " +
                (mode === "arcade" && seconds <= 20 ? "danger" : "")
              }
            >
              <label>
                {training
                  ? "UNTIMED PRACTICE"
                  : mode === "arcade"
                    ? "TIME REMAINING"
                    : "ELAPSED"}
              </label>
              <strong>{training ? "—" : formatTime(seconds)}</strong>
            </div>
          </section>
          <div className="timer-track" hidden={mode !== "arcade" || training}>
            <div style={{ width: `${seconds / 1.2}%` }} />
          </div>
          {training && (
            <div className="practice-briefing">
              <strong>{PRACTICE_HINTS[practiceLevel]}</strong>
              <p>
                No score or time pressure. The 120-second run starts after all
                three boards.
              </p>
            </div>
          )}
          <div className="workspace">
            <aside className="roster">
              <div className="section-label">
                SYSTEM COMPOSITION <span>{alive.length} ONLINE</span>
              </div>
              <div className="role-list">
                {remaining.map(({ role, count }) => (
                  <div
                    className={
                      "role-row " +
                      (role === "GLITCH" ? "target-role " : "") +
                      (!count ? "empty" : "")
                    }
                    key={role}
                  >
                    <div>
                      <strong>
                        {role}
                        {role === "GLITCH" ? " · TARGET" : ""}
                      </strong>
                      <span>×{count}</span>
                    </div>
                    <div className="role-icons">
                      {state.roster
                        .filter((r) => r === role)
                        .map((_, i) => (
                          <span key={i} className={i < count ? "" : "gone"}>
                            <Robot role={role} />
                          </span>
                        ))}
                    </div>
                    <p>{RULES[role]}</p>
                  </div>
                ))}
              </div>
            </aside>
            <section className="arena">
              <div className="section-label">
                <span>
                  OBSERVATION {String(state.rounds.length).padStart(2, "0")}
                </span>
                <span>LEFT ↷ · RIGHT ↶</span>
              </div>
              <div
                ref={boardRef}
                className={
                  "network " + (state.order.length >= 6 ? "dense" : "")
                }
              >
                <div
                  className="orbit"
                  style={{
                    left: boardSize.width / 2 - radiusX,
                    top: boardSize.height / 2 - radiusY,
                    width: radiusX * 2,
                    height: radiusY * 2,
                  }}
                />
                <svg
                  className="edges"
                  preserveAspectRatio="none"
                  viewBox={`0 0 ${boardSize.width} ${boardSize.height}`}
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="arrow"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                    </marker>
                  </defs>
                  {points
                    .filter((p) => alive.includes(p.id))
                    .map((p) => {
                      const target = points.find(
                        (t) => t.id === round.votes[p.id],
                      )!;
                      if (!target) return null;
                      const dx = target.x - p.x,
                        dy = target.y - p.y,
                        length = Math.hypot(dx, dy);
                      if (length === 0)
                        return (
                          <path
                            key={p.id}
                            className={hover === p.id ? "focused" : ""}
                            d={selfVotePath(p.x, p.y, boardSize)}
                            markerMid="url(#arrow)"
                          />
                        );
                      const cx = boardSize.width / 2 + (p.y - target.y) * 0.18,
                        cy = boardSize.height / 2 + (target.x - p.x) * 0.18;
                      const mx = (p.x + 2 * cx + target.x) / 4,
                        my = (p.y + 2 * cy + target.y) / 4;
                      return (
                        <path
                          key={p.id}
                          className={hover === p.id ? "focused" : ""}
                          d={`M ${p.x} ${p.y} Q ${(p.x + cx) / 2} ${(p.y + cy) / 2} ${mx} ${my} Q ${(cx + target.x) / 2} ${(cy + target.y) / 2} ${target.x} ${target.y}`}
                          markerMid="url(#arrow)"
                        />
                      );
                    })}
                </svg>
                <div className="network-center">
                  <span className="center-ring">⏻</span>
                  <small>{god ? "ROOT ACCESS" : "TRUST NO IDENTITY"}</small>
                </div>
                {points.map((p) => {
                  const revealed = state.revealed[p.id],
                    role = revealed || (god ? scenario.roles[p.id] : undefined);
                  return (
                    <div
                      key={p.id}
                      className={
                        "agent " +
                        (revealed ? "offline " : "") +
                        (role === "GLITCH"
                          ? "glitch "
                          : role
                            ? "legitimate "
                            : "")
                      }
                      style={{ left: p.x, top: p.y }}
                      onMouseEnter={() => setHover(p.id)}
                      onMouseLeave={() => setHover(null)}
                    >
                      <div className="agent-id">
                        {p.id}
                        <span>{revealed ? "OFFLINE" : "ONLINE"}</span>
                      </div>
                      <Robot role={role} />
                      <div className="role-slot">
                        {role && <div className="revealed-role">{role}</div>}
                      </div>
                      <div className="vote">
                        {revealed
                          ? "DISCONNECTED"
                          : `${p.id} → ${round.votes[p.id]}`}
                      </div>
                      <button
                        className="kill"
                        aria-label={`Disconnect agent ${p.id}`}
                        disabled={!!revealed || locked}
                        onFocus={() => setHover(p.id)}
                        onBlur={() => setHover(null)}
                        onClick={() => kill(p.id)}
                      >
                        ⏻ <span>DISCONNECT</span>
                      </button>
                    </div>
                  );
                })}
              </div>
              {training && practiceOutcome && (
                <button
                  className="start practice-next"
                  onClick={advancePractice}
                >
                  {practiceOutcome === "retry"
                    ? "RETRY PRACTICE"
                    : practiceLevel === ARCADE_PRACTICE.length - 1
                      ? "START 120-SECOND RUN"
                      : "NEXT PRACTICE BOARD"}
                </button>
              )}
            </section>
          </div>
          <section className="history">
            <div>
              <div className="section-label">VOTING HISTORY</div>
            </div>
            <div className="history-gallery">
              {state.rounds.map((r, i) => (
                <button
                  key={i}
                  className="round-thumb"
                  aria-label={`Open observation ${i + 1}`}
                  onClick={() => setPreview(i)}
                >
                  <RoundMap
                    round={r}
                    order={state.order}
                    revealed={state.revealed}
                    size={140}
                  />
                  <span>
                    T{i + 1}
                    {i === state.rounds.length - 1 ? " · CURRENT" : ""}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </main>
      ) : (
        <main className="results">
          <div className="eyebrow">
            {mode.toUpperCase()} / {god ? "EXPLOITED RUN" : "STANDARD RUN"}
            {mode === "daily" &&
              ` · ${dailyDate} · ${practice ? "PRACTICE" : "FIRST ATTEMPT"} · ${stats.levels === DAILY_LENGTH ? "COMPLETE" : "INCOMPLETE"}`}
          </div>
          <h1>
            SYSTEM
            <br />
            REPORT<span>.</span>
          </h1>
          <div className="report-score">
            <span>FINAL SCORE</span>
            <strong>{stats.score.toLocaleString()}</strong>
          </div>
          <div className="report-grid">
            {[
              ["SYSTEMS SECURED", stats.levels],
              ["GLITCHES NEUTRALIZED", stats.glitches],
              ["LEGITIMATE AGENTS LOST", stats.lost],
              ["PERFECT CONTAINMENTS", stats.perfect],
              ["BEST STREAK", stats.bestStreak],
              ["HIGHEST DIFFICULTY", stats.highest],
              ...(mode !== "arcade" ? [["ELAPSED", formatTime(seconds)]] : []),
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <b>{value}</b>
              </div>
            ))}
          </div>
          <p className="achievement">
            {god
              ? "CRYPTOGRAPHER — You broke the system instead of following its rules."
              : stats.levels && !stats.lost
                ? "ZERO CASUALTIES — Clean hands. Secure systems."
                : stats.levels
                  ? "FIRST CONTAINMENT — The system needed you."
                  : "SYSTEM LOST — Every vote was a clue."}
          </p>
          <div className="result-actions">
            <button className="start" onClick={start}>
              PLAY AGAIN <span>⏻</span>
            </button>
            <button
              className="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    [
                      `🤖 PULL THE PLUG — ${mode.toUpperCase()}`,
                      ...(mode === "daily"
                        ? [
                            `📅 ${new Date(`${dailyDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`,
                          ]
                        : []),
                      ...(practice ? ["🔁 PRACTICE"] : []),
                      ...(god ? ["🔓 EXPLOITED RUN"] : []),
                      "",
                      `🟢 ${stats.levels}${mode === "daily" ? `/${DAILY_LENGTH}` : ""} systems secured`,
                      `🎯 ${stats.perfect} perfect deductions`,
                      `💀 ${stats.lost} diligent agents lost`,
                      "",
                      `⚡ ${stats.score.toLocaleString("en-US")} pts · ⏱ ${formatTime(elapsedAtFinish.current)}`,
                      "",
                      "Everyone has a rule. Except the glitches.",
                      `https://kik0s.github.io/kill-switch/${mode === "daily" ? "?mode=daily" : ""}`,
                    ].join("\n"),
                  );
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? "COPIED" : "COPY RESULT"}
            </button>
          </div>
          <div className="personal-best">
            {god ? "EXPLOITED" : "NORMAL"} {mode.toUpperCase()} BEST ·{" "}
            {mode === "daily"
              ? (() => {
                  const best = read(bestKey(mode, god, dailyDate), null);
                  return best
                    ? `${best.score.toLocaleString()} · ${formatTime(best.seconds)}`
                    : "NO COMPLETED FIRST ATTEMPT";
                })()
              : read(bestKey(mode, god, dailyDate), 0).toLocaleString()}
          </div>
        </main>
      )}
      <footer>
        {screen === "game" ? (
          <button className="end-run" onClick={finish}>
            END RUN
          </button>
        ) : (
          <span>PULL THE PLUG</span>
        )}
        {screen === "game" ? (
          <button
            className="public-key"
            onClick={() => {
              setConsole(true);
              setAuthMessage("");
            }}
          >
            <span>PUBLIC KEY:</span> <strong>{MODULUS}</strong>{" "}
            <span aria-hidden="true">⌘</span>
          </button>
        ) : null}
      </footer>
      {lastKill && (
        <div
          key={lastKill.at}
          className={`kill-toast ${lastKill.role === "GLITCH" ? "glitch" : "innocent"}`}
          role="status"
        >
          <Robot role={lastKill.role} />
          <div>
            <span>DISCONNECTED · AGENT {lastKill.id}</span>
            <strong>{lastKill.role}</strong>
            <p>{lastKill.message}</p>
          </div>
        </div>
      )}
      {preview !== null && state.rounds[preview] && (
        <div className="modal-backdrop" onClick={() => setPreview(null)}>
          <section
            className="console round-preview"
            role="dialog"
            aria-modal="true"
            aria-label={`Observation ${preview + 1}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close preview"
              onClick={() => setPreview(null)}
            >
              ×
            </button>
            <div className="eyebrow">
              OBSERVATION T{preview + 1} / {state.rounds.length}
            </div>
            <RoundMap
              round={state.rounds[preview]}
              order={state.order}
              revealed={state.revealed}
              size={360}
            />
            <ul className="vote-list">
              {state.order
                .filter((id) => state.rounds[preview].votes[id])
                .map((id) => (
                  <li key={id}>
                    {id} → {state.rounds[preview].votes[id]}
                  </li>
                ))}
            </ul>
            <div className="result-actions">
              <button
                className="secondary"
                disabled={preview === 0}
                onClick={() => setPreview(preview - 1)}
              >
                ← PREV
              </button>
              <button
                className="secondary"
                disabled={preview === state.rounds.length - 1}
                onClick={() => setPreview(preview + 1)}
              >
                NEXT →
              </button>
            </div>
          </section>
        </div>
      )}
      {legendOpen && (
        <div className="modal-backdrop" onClick={() => setLegendOpen(false)}>
          <section
            className="rules-modal legend-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="legend-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rules-heading">
              <div className="eyebrow">ROLE LEGEND</div>
              <h2 id="legend-title">
                Everyone has a rule. Except the glitches.
              </h2>
              <button
                className="close"
                aria-label="Close legend"
                onClick={() => setLegendOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="rules-content entry-legend">
              <div className="role-list">
                {ROLES.map((role) => (
                  <div className="role-row" key={role}>
                    <Robot role={role} />
                    <strong>
                      {role}
                      {role === "GLITCH" ? " · YOUR TARGET" : ""}
                    </strong>
                    <p>{RULES[role]}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rules-bottom">
              <button
                className="secondary"
                onClick={() => {
                  setLegendOpen(false);
                  setRulesOpen(true);
                }}
              >
                FULL BRIEFING
              </button>
              <button
                className="start"
                data-dialog-focus
                onClick={() => setLegendOpen(false)}
              >
                GOT IT
              </button>
            </div>
          </section>
        </div>
      )}
      {rulesOpen && (
        <RulesModal
          onClose={() => setRulesOpen(false)}
          inSession={screen === "game"}
          mode={mode}
          onPlay={screen === "landing" ? start : undefined}
        />
      )}
      {consoleOpen && (
        <div className="modal-backdrop" onClick={() => setConsole(false)}>
          <section
            className="console"
            role="dialog"
            aria-modal="true"
            aria-label="Emergency override"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close override"
              onClick={() => setConsole(false)}
            >
              ×
            </button>
            <div className="eyebrow">LEGACY RECOVERY PROTOCOL</div>
            <h2>Emergency override</h2>
            <p>
              {god ? "IDENTITY REGISTRY DECRYPTED" : "IDENTITY REGISTRY LOCKED"}
            </p>
            <p>PUBLIC MODULUS: {MODULUS}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                if (
                  authenticate(String(data.get("p")), String(data.get("q")))
                ) {
                  runGod.current = true;
                  setGod(true);
                  setAuthMessage(
                    "CRYPTOGRAPHIC VERIFICATION SUCCESSFUL · ROOT ACCESS GRANTED · IDENTITY REGISTRY DECRYPTED · GOD MODE ENABLED",
                  );
                  save("achievements", [
                    ...new Set([...read("achievements", []), "CRYPTOGRAPHER"]),
                  ]);
                } else setAuthMessage("AUTHENTICATION REJECTED");
              }}
            >
              <div className="inputs">
                <label>
                  p
                  <input
                    name="p"
                    autoComplete="off"
                    inputMode="numeric"
                    required
                  />
                </label>
                <label>
                  q
                  <input
                    name="q"
                    autoComplete="off"
                    inputMode="numeric"
                    required
                  />
                </label>
              </div>
              <button className="start" type="submit">
                AUTHENTICATE
              </button>
            </form>
            <p role="status" className={god ? "success" : "danger"}>
              {authMessage}
            </p>
            <small>The session clock is still running.</small>
          </section>
        </div>
      )}
    </div>
  );
}
