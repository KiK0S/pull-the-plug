import { describe, it, expect } from "vitest";
import {
  assignments,
  authenticate,
  begin,
  disconnect,
  MODULUS,
  moveScore,
  observe,
  permitted,
  ROLES,
  solve,
  TUTORIAL,
  type PublicState,
  type Scenario,
} from "../src/engine/game";
import { canonical, validate } from "../src/engine/validator";
import { candidate } from "../src/puzzles/generator";
import catalog from "../src/puzzles/catalog.json";
const scenarios = catalog as Scenario[];
describe("constraints", () => {
  const s: Scenario = {
    id: "rules",
    seed: 42,
    difficulty: 1,
    roles: { A: "RIGHTY", B: "GLITCH", C: "NARCISSUS", D: "GLITCH" },
    strategy: 0,
  };
  const state = begin(s);
  it("defines every initial role", () => expect(ROLES).toHaveLength(8));
  it.each([
    ["LEFTY", ["B"]],
    ["RIGHTY", ["D"]],
    ["NARCISSUS", ["A"]],
    ["HUNTER", ["B", "D"]],
    ["TRAITOR", ["A", "C"]],
    ["SWITCH", ["B"]],
    ["STUBBORN", ["A", "B", "C", "D"]],
    ["GLITCH", ["A", "B", "C", "D"]],
  ] as const)("%s permits exactly its documented targets", (role, targets) =>
    expect(permitted(role, "A", s.roles, state, 0)).toEqual(targets),
  );
  it("skips disconnected neighbors while preserving historical order", () => {
    const next = disconnect(s, state, "D").state;
    expect(permitted("RIGHTY", "A", s.roles, next, 1)).toEqual(["C"]);
    expect(permitted("RIGHTY", "A", s.roles, next, 0)).toEqual(["D"]);
    expect(permitted("RIGHTY", "D", s.roles, next, 1)).toEqual([]);
  });
  it("switch alternates on the public turn number", () => {
    const next = disconnect(s, state, "D").state;
    expect(permitted("SWITCH", "A", s.roles, next, 1)).toEqual(["C"]);
  });
  it("stubborn repeats surviving targets and falls back when removed", () => {
    const next = disconnect(s, state, "B").state;
    expect(permitted("STUBBORN", "A", s.roles, next, 1)).toEqual(["D"]);
    const other = disconnect(s, state, "D").state;
    expect(permitted("STUBBORN", "A", s.roles, other, 1)).toEqual([
      "A",
      "B",
      "C",
    ]);
  });
});
describe("solver and transitions", () => {
  it("publishes a stable multiset order that does not encode identities", () => {
    const swapped = {
      ...TUTORIAL,
      roles: { A: "NARCISSUS", B: "RIGHTY", C: "GLITCH" } as Scenario["roles"],
    };
    expect(begin(swapped).roster).toEqual(begin(TUTORIAL).roster);
  });
  it("solves the specified tutorial", () => {
    const result = solve(begin(TUTORIAL));
    expect(result.worlds).toEqual([TUTORIAL.roles]);
    expect(result.glitch).toEqual(["C"]);
    expect(result.legitimate).toEqual(["A", "B"]);
  });
  it("deduplicates role assignments", () =>
    expect(
      assignments(["A", "B", "C"], ["GLITCH", "GLITCH", "LEFTY"]),
    ).toHaveLength(3));
  it("never narrows glitch votes to a generation strategy", () => {
    for (const target of ["A", "B", "C"]) {
      const state = begin(TUTORIAL);
      state.rounds[0].votes.C = target;
      expect(solve(state).worlds).toContainEqual(TUTORIAL.roles);
    }
  });
  it("requires public reveals and all historical evidence", () => {
    const s = scenarios.find((s) => s.metadata!.historyGain > 0)!;
    let state = begin(s);
    state = disconnect(s, state, solve(state).glitch[0]).state;
    expect(solve(state).worlds).toContainEqual(s.roles);
    for (const w of solve(state).worlds)
      for (const [id, role] of Object.entries(state.revealed))
        expect(w[id]).toBe(role);
  });
  it("ignores injected hidden data", () => {
    const state = begin(TUTORIAL);
    expect(
      solve({ ...state, roles: { A: "GLITCH" }, strategy: 999 } as PublicState),
    ).toEqual(solve(state));
  });
  it("reveals mistakes, preserves history, and loses only on the last legitimate agent", () => {
    const state = begin(TUTORIAL),
      first = disconnect(TUTORIAL, state, "A");
    expect(first.outcome).toBe("playing");
    expect(first.state.revealed.A).toBe("RIGHTY");
    expect(first.state.rounds[0]).toEqual(state.rounds[0]);
    expect(first.state.rounds).toHaveLength(2);
    expect(disconnect(TUTORIAL, first.state, "B").outcome).toBe("lost");
    expect(state.revealed).toEqual({});
  });
  it("wins immediately after the final glitch", () => {
    const result = disconnect(TUTORIAL, begin(TUTORIAL), "C");
    expect(result.outcome).toBe("won");
    expect(result.state.revealed.C).toBe("GLITCH");
  });
  it("rejects duplicate and nonexistent disconnections", () => {
    const first = disconnect(TUTORIAL, begin(TUTORIAL), "A");
    expect(disconnect(TUTORIAL, first.state, "A").outcome).toBe("ignored");
    expect(disconnect(TUTORIAL, first.state, "Z").outcome).toBe("ignored");
  });
  it("allows ambiguity while identifying a safe glitch", () => {
    const s = scenarios.find((s) => s.metadata!.initialWorlds > 1)!;
    const result = solve(begin(s));
    expect(result.worlds.length).toBeGreaterThan(1);
    expect(result.glitch.length).toBeGreaterThan(0);
    for (const id of result.glitch)
      expect(result.worlds.every((w) => w[id] === "GLITCH")).toBe(true);
  });
  it("rejects a legal but unsolvable observation", () => {
    const s: Scenario = {
      ...TUTORIAL,
      initial: { A: "C", B: "A", C: "B" },
      roles: { A: "RIGHTY", B: "RIGHTY", C: "GLITCH" },
    };
    expect(validate(s)).toBeNull();
  });
});
describe("catalog guarantees", () => {
  it("ships hundreds of non-equivalent puzzles across seven buckets", () => {
    expect(scenarios.length).toBeGreaterThanOrEqual(300);
    expect(new Set(scenarios.map(canonical)).size).toBe(scenarios.length);
    expect(new Set(scenarios.map((s) => s.difficulty)).size).toBe(7);
  });
  it("reproduces seeds and observations", () => {
    for (const s of scenarios) {
      expect(candidate(s.seed, s.difficulty)).toEqual({
        ...s,
        metadata: undefined,
      });
      expect(begin(s)).toEqual(begin(s));
    }
  });
  it("validates every safe branch in every shipped puzzle", () => {
    for (const s of scenarios) expect(validate(s), s.id).toEqual(s.metadata);
  });
  it("keeps ground truth and legal targets through every possible action path", () => {
    for (const s of scenarios
      .slice(0, 20)
      .concat(scenarios.filter((s) => s.difficulty >= 5).slice(0, 15))) {
      function visit(state: PublicState) {
        expect(solve(state).worlds, s.id).toContainEqual(s.roles);
        const round = state.rounds.at(-1)!;
        for (const id of round.alive) {
          expect(round.alive).toContain(round.votes[id]);
          expect(
            permitted(s.roles[id], id, s.roles, state, state.rounds.length - 1),
          ).toContain(round.votes[id]);
        }
        for (const id of round.alive) {
          const next = disconnect(s, state, id);
          if (next.outcome === "playing") visit(next.state);
        }
      }
      visit(begin(s));
    }
  });
  it("requires sequential discovery in hard buckets and history at the top", () => {
    for (const s of scenarios.filter((s) => s.difficulty >= 5)) {
      expect(s.metadata!.safeMoves).toBeLessThan(
        Object.values(s.roles).filter((r) => r === "GLITCH").length,
      );
      if (s.difficulty >= 6)
        expect(s.metadata!.historyEssentialStates).toBeGreaterThan(0);
    }
  });
  it("normal sampling always belongs to the permitted set", () => {
    for (const s of scenarios) {
      const state = observe(s, {
        order: Object.keys(s.roles),
        roster: Object.values(s.roles),
        rounds: [],
        revealed: {},
      });
      for (const id of state.order)
        expect(permitted(s.roles[id], id, s.roles, state, 0)).toContain(
          state.rounds[0].votes[id],
        );
    }
  });
});
describe("score and override", () => {
  it("rewards perfect containment and penalizes casualties", () => {
    expect(moveScore("GLITCH", false, false)).toBe(100);
    expect(moveScore("LEFTY", false, false)).toBe(-150);
    expect(moveScore("GLITCH", true, true)).toBe(400);
    expect(moveScore("GLITCH", true, false)).toBe(200);
  });
  it("uses the fixed modulus and accepts prime factors in either order", () => {
    expect(MODULUS).toBe(67667);
    expect(authenticate("157", "431")).toBe(true);
    expect(authenticate("431", "157")).toBe(true);
  });
  it.each([
    ["1", "67667"],
    ["-157", "-431"],
    ["157.0", "431"],
    ["157.5", "431"],
    ["", "431"],
    ["157e0", "431"],
    ["0", "0"],
    ["3", "22555"],
    ["NaN", "431"],
    ["Infinity", "0"],
    [" 157", "431"],
  ])("rejects invalid factors %s %s", (p, q) =>
    expect(authenticate(p, q)).toBe(false),
  );
});
