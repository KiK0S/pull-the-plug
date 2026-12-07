import { useEffect, useRef, useState } from "react";
import type { Mode } from "./modes";
import { Robot } from "./Robot";
import { permitted, type Role, type PublicState } from "./engine/game";
const TITLES = [
  "The lab is on lockdown.",
  "Read the system.",
  "Try a kill switch.",
  "Follow the next round.",
  "Keep the lab alive.",
];
type DemoAgent = { id: string; vote?: string; role?: Role; offline?: boolean };
function DemoBoard({
  agents,
  onKill,
}: {
  agents: DemoAgent[];
  onKill?: (id: string) => void;
}) {
  const points = agents.map((agent, index) => ({
    ...agent,
    ...[
      { x: 150, y: 65 },
      { x: 235, y: 190 },
      { x: 65, y: 190 },
    ][index],
  }));
  return (
    <div className="tour-board" role="group" aria-label="Example agent board">
      <svg viewBox="0 0 300 260" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker
            id="tour-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 10 5 0 10z" fill="#aaa" />
          </marker>
        </defs>
        <ellipse
          cx="150"
          cy="145"
          rx="98"
          ry="87"
          fill="none"
          stroke="#333"
          strokeDasharray="3 4"
        />
        {points
          .filter((p) => p.vote && !p.offline)
          .map((p) => {
            const target = points.find((t) => t.id === p.vote)!;
            if (target.id === p.id)
              return (
                <path
                  key={p.id}
                  className="tour-edge"
                  d={`M ${p.x - 30} ${p.y - 16} Q ${p.x - 62} ${p.y - 32} ${p.x - 62} ${p.y} Q ${p.x - 62} ${p.y + 32} ${p.x - 30} ${p.y + 16}`}
                  markerMid="url(#tour-arrow)"
                />
              );
            const cx = (p.x + target.x) / 2,
              cy = (p.y + target.y) / 2 - 25,
              mx = (p.x + 2 * cx + target.x) / 4,
              my = (p.y + 2 * cy + target.y) / 4;
            return (
              <path
                key={p.id}
                className="tour-edge"
                d={`M ${p.x} ${p.y} Q ${(p.x + cx) / 2} ${(p.y + cy) / 2} ${mx} ${my} Q ${(cx + target.x) / 2} ${(cy + target.y) / 2} ${target.x} ${target.y}`}
                markerMid="url(#tour-arrow)"
              />
            );
          })}
      </svg>
      {points.map((p) => (
        <div
          key={p.id}
          role="group"
          aria-label={`Agent ${p.id}${p.vote && !p.offline ? `, votes for ${p.vote}` : ""}${p.role ? `, ${p.role}` : ""}${p.offline ? ", offline" : ""}`}
          className={
            "tour-agent " +
            (p.offline ? "tour-offline " : "") +
            (p.role === "ROGUE" ? "tour-rogue" : "")
          }
          style={{ left: `${p.x / 3}%`, top: p.y }}
        >
          <strong>
            {p.id}
            <small>{p.offline ? "OFFLINE" : ""}</small>
          </strong>
          <Robot role={p.role} />
          <span className="tour-target">
            {p.role || (p.vote ? `${p.id} → ${p.vote}` : "—")}
          </span>
          <button
            aria-label={`Example: disconnect ${p.id}`}
            disabled={!onKill || p.offline}
            onClick={() => onKill?.(p.id)}
          >
            ⏻
          </button>
        </div>
      ))}
    </div>
  );
}
export function RulesModal({
  onClose,
  inSession,
  mode = "arcade",
  onPlay,
}: {
  onClose: () => void;
  inSession: boolean;
  mode?: Mode;
  onPlay?: () => void;
}) {
  const [step, setStep] = useState(0),
    [chosen, setChosen] = useState<string | null>(null),
    [direction, setDirection] = useState<"LEFTY" | "RIGHTY">("LEFTY"),
    [offline, setOffline] = useState(false);
  const content = useRef<HTMLDivElement>(null),
    title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    if (step) title.current?.focus();
  }, [step]);
  const examples: DemoAgent[] = ["X", "Y", "Z"].map((id) => ({
    id,
    vote: chosen === "Y" ? undefined : "Y",
    offline: chosen === id,
    role: chosen === id ? (id === "Y" ? "NARCISSUS" : "ROGUE") : undefined,
  }));
  const directionState: PublicState = {
    order: ["A", "B", "C"],
    roster: [direction, "NARCISSUS", "ROGUE"],
    revealed: offline ? { B: "NARCISSUS" } : {},
    rounds: [{ alive: offline ? ["A", "C"] : ["A", "B", "C"], votes: {} }],
  };
  const target = permitted(
    direction,
    "A",
    { A: direction, B: "NARCISSUS", C: "ROGUE" },
    directionState,
    0,
  )[0];
  const next = () =>
    step < TITLES.length - 1
      ? setStep(step + 1)
      : onPlay
        ? onPlay()
        : onClose();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="rules-modal tour-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rules-heading">
          <div className="eyebrow">
            {step === 0
              ? "NIGHT SHIFT / INCIDENT 01"
              : `HOW TO PLAY · ${step} / 4`}
          </div>
          <h2 id="rules-title" ref={title} data-dialog-focus tabIndex={-1}>
            {TITLES[step]}
          </h2>
          <button className="close" aria-label="Close rules" onClick={onClose}>
            ×
          </button>
        </div>
        <div
          className="rules-content tour-content"
          ref={content}
          tabIndex={0}
          role="region"
          aria-label="Game tour"
        >
          {step === 0 && (
            <div className="mission-briefing">
              <svg
                className="lab-art"
                viewBox="0 0 480 180"
                role="img"
                aria-label="Isolated research lab with a sealed containment chamber"
              >
                <g fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M16 150h448M40 150V35h110v115M330 150V35h110v115M60 55h70v40H60zM350 55h70v40h-70zM60 115h70M350 115h70M150 70h40m100 0h40M150 125h40m100 0h40" />
                  <circle cx="240" cy="90" r="64" />
                  <circle cx="240" cy="90" r="52" />
                  <path d="M223 72h34v31h-34zM216 80h7m34 0h7M233 103v10m14-10v10M240 62v10M180 18h120M180 162h120" />
                </g>
                <g fill="#f7f7f5">
                  <circle cx="232" cy="86" r="3" />
                  <circle cx="248" cy="86" r="3" />
                </g>
                <path d="M237 22h6v17h-6zM237 45h6v6h-6z" fill="#ff4545" />
                <circle cx="409" cy="125" r="4" fill="#ff4545" />
              </svg>
              <p>
                The night shift was supposed to be quiet. Now rogue agents are
                inside the lab’s AI network, and the identity registry is
                locked.
              </p>
              <p>
                You’re the operator at the containment desk. Every non-rogue
                follows a fixed voting rule. Rogues can imitate anyone.
              </p>
              <div className="mission-order">
                <span>YOUR ORDERS</span>
                <strong>
                  Read the votes. Find the rogues.
                  <br />
                  Keep the rest of the lab alive.
                </strong>
              </div>
            </div>
          )}
          {step > 0 && step < 3 && (
            <>
              <div className="tour-roster">
                <div>
                  <strong>
                    ROGUE{" "}
                    <b>×{2 - Number(chosen !== null && chosen !== "Y")}</b>
                  </strong>
                  <span>Can vote for anyone.</span>
                </div>
                <div>
                  <strong>
                    NARCISSUS <b>×{Number(chosen !== "Y")}</b>
                  </strong>
                  <span>Always votes for itself.</span>
                </div>
              </div>
              <DemoBoard
                agents={examples}
                onKill={step === 2 && !chosen ? setChosen : undefined}
              />
              {step === 1 ? (
                <p className="tour-caption">
                  Identities are hidden. Match votes to the role counts.
                </p>
              ) : (
                <div className="tour-caption" role="status">
                  {chosen ? (
                    chosen === "Y" ? (
                      <>
                        <strong className="danger">NON-ROGUE · −150</strong>
                        <p>Only Y votes for itself. Try X or Z.</p>
                        <button
                          className="tour-retry"
                          onClick={() => setChosen(null)}
                        >
                          TRY AGAIN
                        </button>
                      </>
                    ) : (
                      <>
                        <strong className="success">ROGUE · +100</strong>
                        <p>
                          X and Z can’t be NARCISSUS. Either is safe to
                          disconnect.
                        </p>
                      </>
                    )
                  ) : (
                    <p>
                      Only Y votes for itself. Press a rogue’s red kill switch.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <div
                className="tour-options"
                role="group"
                aria-label="Example role"
              >
                {(["LEFTY", "RIGHTY"] as const).map((role) => (
                  <button
                    key={role}
                    aria-pressed={direction === role}
                    onClick={() => setDirection(role)}
                  >
                    {role} {role === "LEFTY" ? "↷" : "↶"}
                  </button>
                ))}
                <button
                  aria-pressed={offline}
                  onClick={() => setOffline(!offline)}
                >
                  {offline ? "RESTORE B" : "SHOW B OFFLINE"}
                </button>
              </div>
              <DemoBoard
                agents={[
                  { id: "A", vote: target, role: direction },
                  { id: "B", offline },
                  { id: "C" },
                ]}
              />
              <div className="tour-history">
                <span>VOTING HISTORY</span>
                <table>
                  <thead>
                    <tr>
                      <th>AGENT</th>
                      <th>T1</th>
                      {offline && <th>T2</th>}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>A</th>
                      <td>{direction === "LEFTY" ? "B" : "C"}</td>
                      {offline && <td>C</td>}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="tour-caption">
                Face the center: LEFTY goes clockwise, RIGHTY counterclockwise.
                Skip offline neighbors; keep earlier votes as evidence.
              </p>
            </>
          )}
          {step === 4 && (
            <>
              <div className="tour-scoreboard">
                <div>
                  <span>LEVEL</span>
                  <strong>02</strong>
                </div>
                <div>
                  <span>SCORE</span>
                  <strong>0400</strong>
                </div>
                <div>
                  <span>{mode === "arcade" ? "TIME LEFT" : "ELAPSED"}</span>
                  <strong className="danger">01:42</strong>
                </div>
              </div>
              <div className="tour-success">
                <span>✓</span>
                <strong>PERFECT CONTAINMENT</strong>
                <p>All rogues removed. No non-rogues lost.</p>
              </div>
              <div className="tour-points">
                <span>
                  Rogue disconnected <b>+100</b>
                </span>
                <span>
                  Non-rogue lost <b>−150</b>
                </span>
                <span>
                  System secured <b>+100</b>
                </span>
                <span>
                  Perfect bonus <b>+200</b>
                </span>
              </div>
              <p className="tour-caption">
                Clear all rogues to advance. Losing the last non-rogue ends your
                run.
                {mode === "arcade"
                  ? " Arcade gives you 120 seconds."
                  : mode === "infinite"
                    ? " Infinite has no time limit. End the run whenever you’re ready."
                    : " Daily has five shared systems and no countdown. Score comes first; faster completion breaks ties. Replays are practice. Resets at midnight UTC."}
              </p>
            </>
          )}
        </div>
        <div className="rules-bottom tour-bottom">
          <div
            className="tour-progress"
            role="group"
            aria-label={`Step ${step + 1} of ${TITLES.length}`}
          >
            {TITLES.map((_, i) => (
              <span key={i} className={i === step ? "current" : ""} />
            ))}
          </div>
          <div className="tour-nav">
            {step > 0 && (
              <button className="secondary" onClick={() => setStep(step - 1)}>
                BACK
              </button>
            )}
            <button className="tour-next" onClick={next}>
              {step < TITLES.length - 1
                ? step === 0
                  ? "BEGIN BRIEFING"
                  : "NEXT"
                : onPlay
                  ? "PLAY"
                  : inSession
                    ? "BACK TO GAME"
                    : "DONE"}
            </button>
          </div>
        </div>
        {inSession && (
          <div className="tour-clock-note">Your session clock is running.</div>
        )}
      </section>
    </div>
  );
}
