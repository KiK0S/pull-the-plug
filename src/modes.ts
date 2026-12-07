import { random, type Scenario } from "./engine/game";

export type Mode = "arcade" | "infinite" | "daily";
export const MODES: Mode[] = ["arcade", "infinite", "daily"];
export const DAILY_LENGTH = 5;
export const utcDay = () => new Date().toISOString().slice(0, 10);
export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

export function dailyPuzzles(catalog: Scenario[], day: string): Scenario[] {
  const seed = [...day].reduce(
    (value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) | 0,
    0,
  );
  const rng = random(seed);
  return Array.from({ length: DAILY_LENGTH }, (_, index) => {
    const pool = catalog
      .filter((s) => s.difficulty === index + 1)
      .sort((a, b) => a.id.localeCompare(b.id, "en"));
    return pool[Math.floor(rng() * pool.length)];
  });
}

export function bestKey(mode: Mode, root: boolean, day: string) {
  const category = root ? "root" : "normal";
  return mode === "arcade"
    ? `best-${category}`
    : mode === "daily"
      ? `best-daily-${day}-${category}`
      : `best-infinite-${category}`;
}
