export const ROLES = [
  "LEFTY",
  "RIGHTY",
  "NARCISSUS",
  "HUNTER",
  "TRAITOR",
  "SWITCH",
  "STUBBORN",
  "GLITCH",
] as const;
export type Role = (typeof ROLES)[number];
export type World = Record<string, Role>;
export type Round = { alive: string[]; votes: Record<string, string> };
export type PublicState = {
  order: string[];
  roster: Role[];
  rounds: Round[];
  revealed: World;
};
export type Scenario = {
  id: string;
  seed: number;
  difficulty: number;
  roles: World;
  strategy: number;
  initial?: Record<string, string>;
  metadata?: Metrics;
};
export type Metrics = {
  initialWorlds: number;
  safeMoves: number;
  paths: number;
  depth: number;
  historyGain: number;
  historyEssentialStates: number;
  forcedDecisions: number;
  worldsByTurn: number[];
  safeByTurn: number[];
  overlap: number;
  entropy: number;
  complexity: number;
  readingComplexity: number;
  randomPerfect: number;
  validation: "generated-transitions";
};
export const RULES: Record<Role, string> = {
  LEFTY: "Votes one place clockwise.",
  RIGHTY: "Votes one place counterclockwise.",
  NARCISSUS: "Always votes for itself.",
  HUNTER: "Votes for any surviving glitch.",
  TRAITOR: "Votes for any non-glitch, including itself.",
  SWITCH: "Left on odd turns. Right on even turns.",
  STUBBORN:
    "Repeats its vote. Any target initially or if its target is offline.",
  GLITCH: "Can vote for anyone. No rules.",
};
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function permitted(
  role: Role,
  id: string,
  world: World,
  state: PublicState,
  index: number,
): string[] {
  const round = state.rounds[index],
    alive = round.alive,
    pos = alive.indexOf(id);
  if (pos < 0) return [];
  const left = alive[(pos + 1) % alive.length],
    right = alive[(pos + alive.length - 1) % alive.length];
  switch (role) {
    case "LEFTY":
      return [left];
    case "RIGHTY":
      return [right];
    case "NARCISSUS":
      return [id];
    case "SWITCH":
      return [index % 2 === 0 ? left : right];
    case "HUNTER":
      return alive.filter((a) => world[a] === "GLITCH");
    case "TRAITOR":
      return alive.filter((a) => world[a] !== "GLITCH");
    case "STUBBORN": {
      const previous = state.rounds[index - 1]?.votes[id];
      return previous && alive.includes(previous) ? [previous] : alive;
    }
    default:
      return alive;
  }
}
export function assignments(order: string[], roster: Role[]): World[] {
  const out: World[] = [],
    counts = new Map<Role, number>();
  roster.forEach((r) => counts.set(r, (counts.get(r) || 0) + 1));
  function visit(i: number, w: World) {
    if (i === order.length) {
      out.push({ ...w });
      return;
    }
    for (const [role, count] of counts)
      if (count) {
        counts.set(role, count - 1);
        w[order[i]] = role;
        visit(i + 1, w);
        counts.set(role, count);
      }
  }
  visit(0, {});
  return out;
}
const worldCache = new Map<string, World[]>();
export function solve(state: PublicState, observationIndexes?: number[]) {
  const key = state.order.join("") + state.roster.slice().sort().join(",");
  let worlds = worldCache.get(key);
  if (!worlds) {
    worlds = assignments(state.order, state.roster);
    worldCache.set(key, worlds);
  }
  const valid = worlds.filter(
    (w) =>
      Object.entries(state.revealed).every(([id, r]) => w[id] === r) &&
      state.rounds.every(
        (round, i) =>
          (observationIndexes && !observationIndexes.includes(i)) ||
          round.alive.every((id) =>
            permitted(w[id], id, w, state, i).includes(round.votes[id]),
          ),
      ),
  );
  const alive = state.order.filter((id) => !state.revealed[id]);
  const possible = Object.fromEntries(
    alive.map((id) => [id, [...new Set(valid.map((w) => w[id]))]]),
  ) as Record<string, Role[]>;
  return {
    worlds: valid,
    possible,
    glitch: alive.filter(
      (id) => valid.length > 0 && possible[id].every((r) => r === "GLITCH"),
    ),
    legitimate: alive.filter(
      (id) => valid.length > 0 && possible[id].every((r) => r !== "GLITCH"),
    ),
    uncertain: alive.filter(
      (id) => possible[id].includes("GLITCH") && possible[id].length > 1,
    ),
  };
}
const STRATEGIES = [
  "random",
  "imitation",
  "framing",
  "coordination",
  "betrayal",
  "ambiguity",
  "adaptive",
] as const;
export function observe(scenario: Scenario, state: PublicState): PublicState {
  const alive = state.order.filter((id) => !state.revealed[id]);
  const next: PublicState = {
    ...state,
    rounds: [...state.rounds, { alive, votes: {} }],
  };
  const index = next.rounds.length - 1;
  const hash = Object.keys(state.revealed)
    .join("")
    .split("")
    .reduce((n, c) => n * 31 + c.charCodeAt(0), 0);
  const rng = random(scenario.seed + index * 7919 + hash),
    votes: Record<string, string> = {};
  for (const id of alive) {
    let options = permitted(
      scenario.roles[id],
      id,
      scenario.roles,
      next,
      index,
    );
    if (scenario.roles[id] === "GLITCH") {
      const mode = STRATEGIES[(scenario.strategy + index) % STRATEGIES.length];
      if (mode === "imitation") {
        const imitation = ROLES[(scenario.seed + id.charCodeAt(0)) % 7];
        options = permitted(imitation, id, scenario.roles, next, index);
      }
      if (mode === "adaptive") {
        const plausible = state.rounds.length
          ? solve(state).possible[id].filter((role) => role !== "GLITCH")
          : ROLES.slice(0, 7);
        const imitation = plausible[Math.floor(rng() * plausible.length)];
        if (imitation)
          options = permitted(imitation, id, scenario.roles, next, index);
      }
      if (mode === "framing")
        options = alive.filter((a) => scenario.roles[a] !== "GLITCH");
      if (mode === "coordination")
        options = [alive[scenario.seed % alive.length]];
      if (mode === "betrayal")
        options = alive.filter(
          (a) => a !== id && scenario.roles[a] === "GLITCH",
        );
    }
    votes[id] = options.length
      ? options[Math.floor(rng() * options.length)]
      : alive[0];
  }
  next.rounds[index].votes =
    index === 0 && scenario.initial ? { ...scenario.initial } : votes;
  if (
    (scenario.strategy + index) % 7 === 5 &&
    !(index === 0 && scenario.initial)
  ) {
    // Greedily maximize public ambiguity; this policy is never a solver constraint.
    for (const id of alive.filter((id) => scenario.roles[id] === "GLITCH")) {
      let bestTarget = next.rounds[index].votes[id],
        mostWorlds = -1;
      for (const target of alive) {
        next.rounds[index].votes[id] = target;
        const count = solve(next).worlds.length;
        if (count > mostWorlds) {
          mostWorlds = count;
          bestTarget = target;
        }
      }
      next.rounds[index].votes[id] = bestTarget;
    }
  }
  return next;
}
export function begin(s: Scenario): PublicState {
  return observe(s, {
    order: Object.keys(s.roles),
    roster: ROLES.flatMap((role) =>
      Object.values(s.roles).filter((value) => value === role),
    ),
    rounds: [],
    revealed: {},
  });
}
export function disconnect(s: Scenario, state: PublicState, id: string) {
  if (state.revealed[id] || !state.order.includes(id))
    return { state, outcome: "ignored" as const };
  const next = { ...state, revealed: { ...state.revealed, [id]: s.roles[id] } };
  const remaining = state.order.filter((a) => !next.revealed[a]);
  if (!remaining.some((a) => s.roles[a] === "GLITCH"))
    return { state: next, outcome: "won" as const };
  if (!remaining.some((a) => s.roles[a] !== "GLITCH"))
    return { state: next, outcome: "lost" as const };
  return { state: observe(s, next), outcome: "playing" as const };
}
export const TUTORIAL: Scenario = {
  id: "tutorial",
  seed: 1,
  difficulty: 1,
  roles: { A: "RIGHTY", B: "NARCISSUS", C: "GLITCH" },
  strategy: 0,
  initial: { A: "C", B: "B", C: "A" },
};
export const SCORE = {
  glitch: 100,
  legitimate: -150,
  complete: 100,
  perfect: 200,
};
export function moveScore(role: Role, won: boolean, perfect: boolean) {
  return (
    (role === "GLITCH" ? SCORE.glitch : SCORE.legitimate) +
    (won ? SCORE.complete + (perfect ? SCORE.perfect : 0) : 0)
  );
}
export const MODULUS = 67667;
export function authenticate(p: string, q: string) {
  const prime = (n: number) => {
    if (!Number.isSafeInteger(n) || n < 2) return false;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  };
  if (!/^\d+$/.test(p) || !/^\d+$/.test(q)) return false;
  const a = Number(p),
    b = Number(q);
  return a * b === MODULUS && prime(a) && prime(b);
}
