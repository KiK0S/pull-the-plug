// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { App } from "../src/App";
let root: Root, container: HTMLDivElement;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const click = (selector: string) =>
  act(() => {
    const el = container.querySelector<HTMLButtonElement>(selector);
    if (!el) throw Error(`Missing ${selector}`);
    el.click();
  });
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const closeTour = () => {
  if (container.querySelector(".rules-modal"))
    click('[aria-label="Close rules"]');
};
const start = () => {
  closeTour();
  click(".start");
};
const kill = (id: string) => click(`[aria-label="Disconnect agent ${id}"]`);
function unlock() {
  click(".public-key");
  const p = container.querySelector<HTMLInputElement>('[name="p"]')!,
    q = container.querySelector<HTMLInputElement>('[name="q"]')!;
  p.value = "157";
  q.value = "431";
  act(() =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  click('[aria-label="Close override"]');
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.useFakeTimers();
  localStorage.clear();
  history.replaceState(null, "", "/");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<App />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const choose = (index: number) => {
  closeTour();
  click(`.mode-toggle button:nth-child(${index})`);
};
const startTutorial = () => {
  closeTour();
  click(".rules-trigger");
  for (let i = 0; i < 6; i++) click(".tour-next");
};
const level = () => container.querySelector(".hud .eyebrow")?.textContent;
const clearLevel = () => {
  const current = level();
  while (level() === current && !container.querySelector(".results")) {
    click(".agent.glitch:not(.offline) .kill");
    advance(750);
  }
};
describe("session and interface", () => {
  it("starts arcade straight into the timed run with no revealed identities", () => {
    start();
    expect(level()).toContain("LEVEL 01");
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
    expect(container.querySelector(".clock strong")?.textContent).toBe("02:00");
    expect(container.querySelector(".skip-tutorial")).toBeNull();
  });
  it("runs the tutorial from the rulebook with toasts and no hint copy", () => {
    startTutorial();
    expect(level()).toContain("TUTORIAL 1 / 3");
    expect(container.querySelector(".clock")).toBeNull();
    expect(container.textContent).not.toContain("No score or time pressure");
    expect(
      [...container.querySelectorAll(".vote")].map((e) => e.textContent),
    ).toEqual(["A → A", "B → A"]);
    expect(container.querySelectorAll(".role-icons .robot")).toHaveLength(2);
    kill("B");
    expect(container.querySelector(".kill-toast.glitch")?.textContent).toContain(
      "GLITCH",
    );
    click(".practice-next");
    expect(level()).toContain("TUTORIAL 2 / 3");
    kill("B");
    click(".practice-next");
    kill("A");
    expect(container.querySelector(".kill-toast.innocent")).not.toBeNull();
    click(".practice-next");
    expect(level()).toContain("TUTORIAL 3 / 3");
    kill("C");
    click(".practice-next");
    expect(level()).toContain("LEVEL 01");
    expect(container.querySelector(".clock strong")?.textContent).toBe("02:00");
  });
  it("skips the tutorial into a clean timed run", () => {
    startTutorial();
    kill("A");
    click(".skip-tutorial");
    expect(level()).toContain("LEVEL 01");
    expect(container.querySelector(".hud-number strong")?.textContent).toBe(
      "0000",
    );
    expect(container.querySelector(".clock strong")?.textContent).toBe("02:00");
  });
  it("blocks duplicate activation and progresses immediately after containment", () => {
    choose(2);
    start();
    kill("C");
    kill("A");
    expect(container.querySelector(".kill-toast")?.textContent).toContain(
      "Perfect containment.",
    );
    expect(container.querySelectorAll(".offline")).toHaveLength(1);
    expect(container.querySelector(".hud-number strong")?.textContent).toBe(
      "0400",
    );
    advance(750);
    expect(level()).toContain("LEVEL 02");
    expect(container.querySelectorAll(".agent")).toHaveLength(4);
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
  });
  it("keeps every round in the history gallery and updates composition after a mistake", () => {
    choose(2);
    start();
    kill("A");
    expect(
      container.querySelector(".offline .revealed-role")?.textContent,
    ).toBe("RIGHTY");
    expect(container.querySelectorAll(".round-thumb")).toHaveLength(2);
    click(".round-thumb");
    expect(
      container.querySelector(".round-preview .round-map")?.getAttribute(
        "aria-label",
      ),
    ).toContain("A votes C");
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(container.querySelector(".round-preview")).toBeNull();
    expect(container.querySelector(".role-row.empty")?.textContent).toContain(
      "RIGHTY",
    );
    advance(260);
    kill("B");
    expect(container.textContent).toContain("SYSTEMREPORT");
    expect(container.textContent).toContain("STANDARD RUN");
  });
  it("expires at the global deadline, including with the override open", () => {
    start();
    advance(119000);
    expect(container.textContent).toContain("00:01");
    click(".public-key");
    advance(1000);
    expect(container.querySelector(".console")).toBeNull();
    expect(container.querySelector(".results")).not.toBeNull();
  });
  it("keeps the original global deadline across levels", () => {
    start();
    advance(60000);
    unlock();
    clearLevel();
    expect(level()).toContain("LEVEL 02");
    advance(60000);
    expect(container.querySelector(".results")).not.toBeNull();
  });
  it("reveals every identity in root mode, persists across levels, and resets on replay", () => {
    choose(2);
    start();
    unlock();
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(3);
    expect(container.querySelectorAll(".agent.glitch")).toHaveLength(1);
    kill("C");
    advance(750);
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(4);
    click(".end-run");
    expect(container.textContent).toContain("EXPLOITED RUN");
    expect(container.textContent).toContain("CRYPTOGRAPHER");
    expect(localStorage.getItem("best-infinite-root")).toBe("400");
    expect(localStorage.getItem("best-infinite-normal")).toBeNull();
    start();
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
    expect(container.querySelector(".clock strong")?.textContent).toBe("00:00");
  });
  it("stores arcade bests separately from root runs", () => {
    start();
    advance(120000);
    expect(container.querySelector(".results")).not.toBeNull();
    expect(localStorage.getItem("best-normal")).toBe("0");
    expect(localStorage.getItem("best-root")).toBeNull();
  });
  it("rejects invalid overrides without revealing roles and closes with Escape", () => {
    start();
    click(".public-key");
    container.querySelector<HTMLInputElement>('[name="p"]')!.value = "1";
    container.querySelector<HTMLInputElement>('[name="q"]')!.value = "67667";
    act(() =>
      container
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    expect(container.textContent).toContain("AUTHENTICATION REJECTED");
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(container.querySelector(".console")).toBeNull();
  });
});

describe("game tour", () => {
  const openTour = (steps = 0) => {
    closeTour();
    click(".rules-trigger");
    for (let i = 0; i < steps; i++) click(".tour-next");
  };
  it("opens on the story at page load, then rules, then roles", () => {
    expect(container.textContent).toContain("The lab is on lockdown.");
    expect(container.textContent).not.toContain("BRIEFING");
    click(".tour-next");
    expect(container.querySelectorAll(".tour-agent")).toHaveLength(3);
    for (let i = 0; i < 4; i++) click(".tour-next");
    expect(
      container.querySelectorAll(".rules-modal .entry-legend .robot"),
    ).toHaveLength(8);
    expect(container.querySelector(".rules-library")).toBeNull();
    closeTour();
    expect(container.querySelector(".landing .entry-legend")).toBeNull();
  });
  it("reopens from Rules and restores keyboard focus on Escape", () => {
    closeTour();
    const trigger =
      container.querySelector<HTMLButtonElement>(".rules-trigger")!;
    trigger.focus();
    click(".rules-trigger");
    expect(container.querySelector(".rules-modal")).not.toBeNull();
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(container.querySelector(".rules-modal")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it("shows a solved deduction as a static picture", () => {
    openTour(2);
    expect(container.querySelector(".tour-caption")?.textContent).toContain(
      "X · GLITCH · +100",
    );
    expect(
      container.querySelector(".tour-agent.tour-offline")?.textContent,
    ).toContain("X");
    expect(container.querySelectorAll(".tour-board button")).toHaveLength(0);
    expect(container.querySelector(".game")).toBeNull();
    expect(localStorage.length).toBe(0);
  });
  it("illustrates both directions and skipping an offline neighbor", () => {
    openTour(3);
    expect(
      [...container.querySelectorAll(".tour-figures figure")].map(
        (f) => f.querySelector(".tour-target")?.textContent,
      ),
    ).toEqual(["LEFTY → B", "RIGHTY → C", "LEFTY → C"]);
  });
  it("starts the tutorial after the final tour step", () => {
    openTour(5);
    expect(container.textContent).toContain("Except the glitches.");
    click(".tour-next");
    expect(container.querySelector(".rules-modal")).toBeNull();
    expect(level()).toContain("TUTORIAL 1 / 3");
    expect(container.querySelector(".skip-tutorial")).not.toBeNull();
  });
  it("keeps the active session clock running and dismisses at expiry", () => {
    start();
    click(".rules-trigger");
    advance(1000);
    expect(container.querySelector(".clock strong")?.textContent).toBe("01:59");
    expect(container.textContent).toContain("Your session clock is running.");
    advance(119000);
    expect(container.querySelector(".rules-modal")).toBeNull();
    expect(container.querySelector(".results")).not.toBeNull();
  });
  it("lists GLITCH first and removes redundant roster copy", () => {
    start();
    expect(container.querySelector(".role-row strong")?.textContent).toContain(
      "GLITCH",
    );
    expect(container.querySelector(".roster h2")).toBeNull();
    expect(container.querySelector(".rule-note")).toBeNull();
  });
});

describe("session modes", () => {
  it("keeps infinite running beyond two minutes and stores a separate best", () => {
    choose(2);
    start();
    kill("C");
    advance(180000);
    expect(container.querySelector(".game")).not.toBeNull();
    expect(container.querySelector(".clock strong")?.textContent).toBe("03:00");
    click(".end-run");
    expect(localStorage.getItem("best-infinite-normal")).toBe("400");
    expect(localStorage.getItem("best-normal")).toBeNull();
  });
  it("locks mode changes during a run", () => {
    start();
    click(".mode-toggle button:nth-child(2)");
    expect(
      container.querySelector('.mode-toggle button[aria-pressed="true"]')
        ?.textContent,
    ).toBe("ARCADE");
  });
  it("replays the same daily board as practice without a countdown", () => {
    choose(3);
    start();
    const votes = container.querySelector(".network")?.textContent;
    advance(180000);
    expect(container.querySelector(".game")).not.toBeNull();
    click(".end-run");
    start();
    expect(container.textContent).toContain("PRACTICE");
    expect(container.querySelector(".network")?.textContent).toBe(votes);
    expect(container.querySelector(".clock strong")?.textContent).toBe("00:00");
  });
  it("ends Daily after five systems and separates exploited results", () => {
    choose(3);
    start();
    unlock();
    for (let level = 0; level < 5; level++) {
      while (container.querySelector(".agent.glitch:not(.offline) .kill")) {
        click(".agent.glitch:not(.offline) .kill");
        if (container.querySelector(".results")) break;
        if (
          container
            .querySelector(".kill-toast")
            ?.textContent?.toLowerCase()
            .includes("containment")
        )
          break;
        advance(260);
      }
      if (level < 4) advance(750);
    }
    expect(container.querySelector(".results")).not.toBeNull();
    expect(container.textContent).toContain("FIRST ATTEMPT · COMPLETE");
    expect(container.textContent).toContain("EXPLOITED RUN");
    const date = new Date().toISOString().slice(0, 10);
    expect(localStorage.getItem(`best-daily-${date}-root`)).not.toBeNull();
    expect(localStorage.getItem(`best-daily-${date}-normal`)).toBeNull();
  });
});
