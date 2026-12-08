import { useEffect, useRef, useState } from "react";
import type { Mode } from "./modes";
import { Robot } from "./Robot";
import { ROLES, RULES, type Role } from "./engine/game";
const TITLES = [
  "Everyone has a rule. Except the glitches.",
  "The lab is on lockdown.",
  "Read the system.",
  "Disconnect a glitch.",
  "Follow the direction.",
  "Keep the lab alive.",
];
type DemoAgent = { id: string; vote?: string; role?: Role; offline?: boolean };
function DemoBoard({ agents }: { agents: DemoAgent[] }) {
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
            (p.role === "GLITCH" ? "tour-glitch" : "")
          }
          style={{ left: `${p.x / 3}%`, top: p.y }}
        >
          <strong>
            {p.id}
            <small>{p.offline ? "OFFLINE" : ""}</small>
          </strong>
          <Robot role={p.role} />
          <span className="tour-target">
            {p.role && p.vote && !p.offline
              ? `${p.role} → ${p.vote}`
              : p.role || (p.vote ? `${p.id} → ${p.vote}` : "—")}
          </span>
          <span className="tour-switch" aria-hidden="true">
            ⏻
          </span>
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
  const [step, setStep] = useState(0);
  const tour = step - 1;
  const content = useRef<HTMLDivElement>(null),
    title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    if (step) title.current?.focus();
  }, [step]);
  const examples: DemoAgent[] = ["X", "Y", "Z"].map((id) => ({
    id,
    vote: "Y",
    offline: tour === 2 && id === "X",
    role: tour === 2 && id === "X" ? "GLITCH" : undefined,
  }));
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
              ? "ROLE LEGEND"
              : tour === 0
                ? "NIGHT SHIFT / INCIDENT 01"
                : `HOW TO PLAY · ${tour} / 4`}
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
            <div className="entry-legend">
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
          )}
          {tour === 0 && (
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
                The night shift was supposed to be quiet. Now glitch agents are
                inside the lab’s AI network, and the identity registry is
                locked.
              </p>
              <p>
                You’re the operator at the containment desk. Every non-glitch
                follows a fixed voting rule. Glitches can imitate anyone.
              </p>
              <div className="mission-order">
                <span>YOUR ORDERS</span>
                <strong>
                  Read the votes. Find the glitches.
                  <br />
                  Keep the rest of the lab alive.
                </strong>
              </div>
            </div>
          )}
          {tour > 0 && tour < 3 && (
            <>
              <div className="tour-roster">
                <div>
                  <strong>
                    GLITCH <b>×{tour === 2 ? 1 : 2}</b>
                  </strong>
                  <span>Can vote for anyone.</span>
                </div>
                <div>
                  <strong>
                    NARCISSUS <b>×1</b>
                  </strong>
                  <span>Always votes for itself.</span>
                </div>
              </div>
              <DemoBoard agents={examples} />
              {tour === 1 ? (
                <p className="tour-caption">
                  Identities are hidden. Match votes to the role counts.
                </p>
              ) : (
                <div className="tour-caption">
                  <strong className="success">X · GLITCH · +100</strong>
                  <p>
                    Only Y votes for itself, so X and Z can’t be NARCISSUS.
                    Pulling a glitch’s red plug disconnects it. Disconnecting Y
                    would cost −150.
                  </p>
                </div>
              )}
            </>
          )}
          {tour === 3 && (
            <>
              <div className="tour-figures">
                {(
                  [
                    ["LEFTY ↷ · clockwise", "LEFTY", "B", false],
                    ["RIGHTY ↶ · counterclockwise", "RIGHTY", "C", false],
                    ["LEFTY · B offline, skipped", "LEFTY", "C", true],
                  ] as const
                ).map(([label, role, vote, offline]) => (
                  <figure key={label}>
                    <DemoBoard
                      agents={[
                        { id: "A", vote, role },
                        { id: "B", offline },
                        { id: "C" },
                      ]}
                    />
                    <figcaption>{label}</figcaption>
                  </figure>
                ))}
              </div>
              <p className="tour-caption">
                Face the center: LEFTY goes clockwise, RIGHTY counterclockwise.
                Skip offline neighbors; keep earlier votes as evidence.
              </p>
            </>
          )}
          {tour === 4 && (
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
                <p>All glitches removed. No non-glitches lost.</p>
              </div>
              <div className="tour-points">
                <span>
                  Glitch disconnected <b>+100</b>
                </span>
                <span>
                  Non-glitch lost <b>−150</b>
                </span>
                <span>
                  System secured <b>+100</b>
                </span>
                <span>
                  Perfect bonus <b>+200</b>
                </span>
              </div>
              <p className="tour-caption">
                Clear all glitches to advance. Losing the last non-glitch ends
                your run.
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
            {step > 0 ? (
              <button className="secondary" onClick={() => setStep(step - 1)}>
                BACK
              </button>
            ) : (
              <button className="secondary" onClick={onClose}>
                GOT IT
              </button>
            )}
            <button className="tour-next" onClick={next}>
              {step < TITLES.length - 1
                ? step === 0
                  ? "FULL BRIEFING"
                  : step === 1
                    ? "BEGIN BRIEFING"
                    : "NEXT"
                : onPlay
                  ? "PLAY TUTORIAL"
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
