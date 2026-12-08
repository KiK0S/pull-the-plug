import { random, ROLES, type Role, type Scenario } from "../engine/game";
export function candidate(seed: number, difficulty: number): Scenario {
  const rng = random(seed),
    n =
      difficulty === 1
        ? 3
        : difficulty === 2
          ? 4
          : difficulty === 3
            ? 4 + (seed % 2)
            : difficulty === 4
              ? 5
              : difficulty < 7
                ? 6
                : 6 + (seed % 3);
  const glitchCount = difficulty < 3 ? 1 : difficulty < 6 ? 2 : 2 + (seed % 2);
  const available: Role[] =
    difficulty === 1
      ? ["LEFTY", "RIGHTY", "NARCISSUS"]
      : difficulty < 5
        ? ["LEFTY", "RIGHTY", "NARCISSUS", "HUNTER", "TRAITOR"]
        : [...ROLES.slice(0, 7)];
  const roles: Role[] = Array.from({ length: glitchCount }, () => "GLITCH");
  while (roles.length < n)
    roles.push(available[Math.floor(rng() * available.length)]);
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  return {
    id: `p-${difficulty}-${seed}`,
    seed,
    difficulty,
    roles: Object.fromEntries(
      roles.map((r, i) => [String.fromCharCode(65 + i), r]),
    ),
    strategy: seed % 7,
  };
}
