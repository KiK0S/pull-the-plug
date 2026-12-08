import { writeFileSync } from "node:fs";
import { candidate } from "../src/puzzles/generator";
import { canonical, validate } from "../src/engine/validator";
import { TUTORIAL, type Scenario } from "../src/engine/game";
const target = Number(process.argv[2] || 50),
  catalog: Scenario[] = [],
  seen = new Set<string>(),
  report = {
    candidates: 0,
    accepted: 0,
    rejected: { unsolvable: 0, equivalent: 0, difficulty: 0 },
    buckets: {} as Record<number, number>,
    elapsedMs: 0,
    validationMs: 0,
  };
const start = performance.now();
for (let difficulty = 1; difficulty <= 7; difficulty++) {
  let count = 0;
  for (let attempt = 1; attempt <= 100000 && count < target; attempt++) {
    const s = candidate(difficulty * 100000 + attempt, difficulty);
    report.candidates++;
    const key = canonical(s);
    if (seen.has(key)) {
      report.rejected.equivalent++;
      continue;
    }
    const validationStart = performance.now();
    const metadata = validate(s);
    report.validationMs += performance.now() - validationStart;
    if (!metadata) {
      report.rejected.unsolvable++;
      continue;
    }
    const glitches = Object.values(s.roles).filter((r) => r === "GLITCH").length;
    if (
      (difficulty === 1 && metadata.initialWorlds !== 1) ||
      (difficulty >= 4 && metadata.initialWorlds < 2) ||
      (difficulty >= 5 && metadata.safeMoves === glitches) ||
      (difficulty >= 6 && metadata.historyEssentialStates === 0)
    ) {
      report.rejected.difficulty++;
      continue;
    }
    seen.add(key);
    catalog.push({ ...s, metadata });
    count++;
  }
  report.buckets[difficulty] = count;
  console.log(`Difficulty ${difficulty}: ${count} scenarios`);
}
const tutorialMetadata = validate(TUTORIAL);
if (!tutorialMetadata) throw Error("Tutorial invalid");
report.accepted = catalog.length;
report.validationMs = Math.round(report.validationMs);
report.elapsedMs = Math.round(performance.now() - start);
writeFileSync(
  "src/puzzles/catalog.json",
  JSON.stringify(catalog, null, 2) + "\n",
);
writeFileSync(
  "scripts/generation-report.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
