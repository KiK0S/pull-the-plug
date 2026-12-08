import type { Round, World } from "./engine/game";
import { networkLayout } from "./networkLayout";

export function RoundMap({
  round,
  order,
  revealed,
  size,
}: {
  round: Round;
  order: string[];
  revealed: World;
  size: number;
}) {
  const r = size * 0.075,
    center = size / 2;
  const { points } = networkLayout(order, {
    width: size,
    height: size,
    cardWidth: r * 5,
    cardHeight: r * 5,
  });
  const at = (id: string) => points.find((p) => p.id === id)!;
  return (
    <svg
      className="round-map"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={order
        .filter((id) => round.votes[id])
        .map((id) => `${id} votes ${round.votes[id]}`)
        .join(", ")}
    >
      <defs>
        <marker
          id="mini-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>
      {order.map((id) => {
        const target = round.votes[id];
        if (!target) return null;
        const p = at(id),
          t = at(target);
        if (id === target) {
          const ox = p.x - center,
            oy = p.y - center,
            len = Math.hypot(ox, oy) || 1;
          return (
            <circle
              key={id}
              className="vote-line"
              cx={p.x + (ox / len) * r * 1.6}
              cy={p.y + (oy / len) * r * 1.6}
              r={r * 0.75}
            />
          );
        }
        const dx = t.x - p.x,
          dy = t.y - p.y,
          len = Math.hypot(dx, dy),
          ux = dx / len,
          uy = dy / len;
        // ponytail: bend every edge to the same side so A→B and B→A never overlap
        const bend = len * 0.12;
        return (
          <path
            key={id}
            className="vote-line"
            d={`M ${p.x + ux * r} ${p.y + uy * r} Q ${(p.x + t.x) / 2 - uy * bend} ${(p.y + t.y) / 2 + ux * bend} ${t.x - ux * (r + 2)} ${t.y - uy * (r + 2)}`}
            markerEnd="url(#mini-arrow)"
          />
        );
      })}
      {points.map((p) => (
        <g
          key={p.id}
          className={
            "map-node " +
            (!round.alive.includes(p.id)
              ? "gone"
              : revealed[p.id] === "GLITCH"
                ? "glitch"
                : "")
          }
        >
          <circle cx={p.x} cy={p.y} r={r} />
          <text x={p.x} y={p.y} dy="0.35em" fontSize={r * 1.1}>
            {p.id}
          </text>
        </g>
      ))}
    </svg>
  );
}
