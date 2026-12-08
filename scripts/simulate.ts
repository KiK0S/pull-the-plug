import catalog from "../src/puzzles/catalog.json";
import {
  begin,
  disconnect,
  moveScore,
  random,
  solve,
  type Scenario,
} from "../src/engine/game";
const rng = random(842),
  runs = Number(process.argv[2] || 10),
  report = {
    solver: { runs: 0, wins: 0, perfect: 0, score: 0 },
    random: { runs: 0, wins: 0, perfect: 0, score: 0 },
  };
for (const s of catalog as Scenario[])
  for (const mode of ["solver", "random"] as const)
    for (let run = 0; run < (mode === "solver" ? 1 : runs); run++) {
      let state = begin(s),
        lost = false;
      const result = report[mode];
      result.runs++;
      while (true) {
        const available =
          mode === "solver"
            ? solve(state).glitch
            : state.order.filter((id) => !state.revealed[id]);
        if (!available.length) throw Error(`No safe move: ${s.id}`);
        const id = available[Math.floor(rng() * available.length)],
          role = s.roles[id];
        lost ||= role !== "GLITCH";
        const next = disconnect(s, state, id);
        result.score += moveScore(role, next.outcome === "won", !lost);
        state = next.state;
        if (next.outcome !== "playing") {
          if (next.outcome === "won") {
            result.wins++;
            result.perfect += Number(!lost);
          }
          break;
        }
      }
    }
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(report).map(([k, v]) => [
        k,
        {
          ...v,
          averageScore: Math.round(v.score / v.runs),
          perfectRate: v.perfect / v.runs,
        },
      ]),
    ),
    null,
    2,
  ),
);
