import { it, expect } from "vitest";
import { networkLayout, selfVotePath } from "../src/networkLayout";
import { solve, type PublicState } from "../src/engine/game";
it("keeps every card and self-vote curve within desktop, tablet and phone boards", () => {
  for (const width of [288, 304, 358, 540])
    for (let count = 3; count <= 8; count++) {
      const small = width < 540,
        dense = count >= 6;
      const size = {
        width,
        height: small ? (dense ? 480 : 440) : 540,
        cardWidth: small
          ? dense
            ? width <= 304
              ? 64
              : 72
            : 76
          : dense
            ? 92
            : 104,
        cardHeight: small ? (dense ? 108 : 142) : dense ? 124 : 170,
      };
      const { points } = networkLayout(
        Array.from({ length: count }, (_, i) => String(i)),
        size,
      );
      for (const p of points) {
        expect(p.x - size.cardWidth / 2).toBeGreaterThanOrEqual(11.9);
        expect(p.x + size.cardWidth / 2).toBeLessThanOrEqual(size.width - 11.9);
        expect(p.y - size.cardHeight / 2).toBeGreaterThanOrEqual(11.9);
        expect(p.y + size.cardHeight / 2).toBeLessThanOrEqual(
          size.height - 11.9,
        );
        const coordinates = selfVotePath(p.x, p.y, size)
          .match(/-?\d+(?:\.\d+)?/g)!
          .map(Number);
        coordinates.forEach((value, i) => {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(i % 2 ? size.height : size.width);
        });
        for (const other of points.filter((q) => q.id !== p.id))
          expect(
            Math.abs(p.x - other.x) >= size.cardWidth ||
              Math.abs(p.y - other.y) >= size.cardHeight,
            `${width}/${count}: ${p.id},${other.id}`,
          ).toBe(true);
      }
    }
});
it("the guide deduction follows only from its published example", () => {
  const example: PublicState = {
    order: ["X", "Y", "Z"],
    roster: ["NARCISSUS", "GLITCH", "GLITCH"],
    revealed: {},
    rounds: [{ alive: ["X", "Y", "Z"], votes: { X: "Y", Y: "Y", Z: "Y" } }],
  };
  expect(solve(example).glitch).toEqual(["X", "Z"]);
  expect(solve(example).legitimate).toEqual(["Y"]);
});
