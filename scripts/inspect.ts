import catalog from "../src/puzzles/catalog.json";
import {
  begin,
  disconnect,
  solve,
  TUTORIAL,
  type Scenario,
} from "../src/engine/game";
import { candidate } from "../src/puzzles/generator";
import { validate } from "../src/engine/validator";
const key = process.argv[2] || "tutorial";
const scenario: Scenario =
  key === "tutorial"
    ? TUTORIAL
    : (catalog as Scenario[]).find((s) => s.id === key) ||
      candidate(Number(key), Number(process.argv[3] || 5));
console.log("Scenario", scenario, "Metrics", validate(scenario));
let state = begin(scenario);
for (const action of [...(process.argv[4] || ""), ""]) {
  const result = solve(state);
  console.log(
    JSON.stringify(
      {
        round: state.rounds.at(-1),
        revealed: state.revealed,
        candidates: result.worlds,
        possible: result.possible,
        safe: result.glitch,
        actions: state.order
          .filter((id) => !state.revealed[id])
          .map((id) => ({
            id,
            provable: result.glitch.includes(id),
            outcome: disconnect(scenario, state, id).outcome,
          })),
      },
      null,
      2,
    ),
  );
  if (action) {
    const next = disconnect(scenario, state, action);
    state = next.state;
    if (next.outcome !== "playing") break;
  }
}
