import {
  begin,
  disconnect,
  solve,
  type Scenario,
  type PublicState,
  type Metrics,
} from "./game";
export const DIFFICULTY_WEIGHTS = {
  worlds: 1,
  depth: 3,
  history: 2,
  overlap: 1,
};
export function validate(s: Scenario): Metrics | null {
  const first = begin(s),
    initial = solve(first);
  if (!initial.worlds.length || !initial.glitch.length) return null;
  const worldsByTurn: number[] = [],
    safeByTurn: number[] = [];
  let historyEssentialStates = 0,
    forcedDecisions = 0;
  let historyGain = 0,
    depth = 0,
    paths = 0;
  function visit(state: PublicState, d: number): boolean {
    const result = solve(state);
    if (
      !result.worlds.some((world) =>
        state.order.every((id) => world[id] === s.roles[id]),
      )
    )
      return false;
    worldsByTurn.push(result.worlds.length);
    safeByTurn.push(result.glitch.length);
    depth = Math.max(depth, d);
    if (result.glitch.length === 1) forcedDecisions++;
    if (state.rounds.length > 1) {
      const currentOnly = solve(state, [state.rounds.length - 1]);
      historyGain += Math.max(
        0,
        currentOnly.worlds.length - result.worlds.length,
      );
      if (!currentOnly.glitch.length && result.glitch.length)
        historyEssentialStates++;
    }
    if (!result.glitch.length) return false;
    let all = true;
    for (const id of result.glitch) {
      const next = disconnect(s, state, id);
      if (next.outcome === "won") {
        paths++;
        depth = Math.max(depth, d + 1);
      } else if (next.outcome !== "playing" || !visit(next.state, d + 1))
        all = false;
    }
    return all;
  }
  if (!visit(first, 0)) return null;
  const overlap = Object.values(initial.possible).reduce(
    (n, r) => n + Math.max(0, r.length - 1),
    0,
  );
  const n = first.order.length,
    r = first.roster.filter((x) => x === "GLITCH").length;
  let randomPerfect = 1;
  for (let i = 0; i < r; i++) randomPerfect *= (r - i) / (n - i);
  return {
    initialWorlds: initial.worlds.length,
    safeMoves: initial.glitch.length,
    paths,
    depth,
    historyGain,
    historyEssentialStates,
    forcedDecisions,
    worldsByTurn,
    safeByTurn,
    overlap,
    entropy: Math.log2(initial.worlds.length),
    complexity:
      Math.log2(initial.worlds.length + 1) * DIFFICULTY_WEIGHTS.worlds +
      depth * DIFFICULTY_WEIGHTS.depth +
      historyGain * DIFFICULTY_WEIGHTS.history +
      overlap * DIFFICULTY_WEIGHTS.overlap,
    readingComplexity: new Set(first.roster).size,
    randomPerfect,
    validation: "generated-transitions",
  };
}
export function canonical(s: Scenario) {
  const state = begin(s),
    ids = state.order;
  return ids
    .map((_, shift) => {
      const order = [...ids.slice(shift), ...ids.slice(0, shift)];
      return order
        .map(
          (id) => `${s.roles[id]}:${order.indexOf(state.rounds[0].votes[id])}`,
        )
        .join("|");
    })
    .sort()[0];
}
