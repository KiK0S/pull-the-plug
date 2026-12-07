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
describe("session and interface", () => {
  it("starts in one click with no revealed identities and readable votes", () => {
    start();
    expect(container.querySelectorAll(".agent")).toHaveLength(3);
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
    expect(
      [...container.querySelectorAll(".vote")].map((e) => e.textContent),
    ).toEqual(["A → C", "B → B", "C → A"]);
    expect(container.querySelectorAll(".agent .robot")[0].innerHTML).toBe(
      container.querySelectorAll(".agent .robot")[2].innerHTML,
    );
    expect(container.textContent).toContain("02:00");
  });
  it("blocks duplicate activation and progresses immediately after containment", () => {
    start();
    kill("C");
    kill("A");
    expect(container.textContent).toContain("PERFECT CONTAINMENT");
    expect(container.querySelectorAll(".offline")).toHaveLength(1);
    expect(container.querySelector(".hud-number strong")?.textContent).toBe(
      "0400",
    );
    advance(750);
    expect(container.textContent).toContain("LEVEL 02");
    expect(container.querySelectorAll(".agent")).toHaveLength(4);
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
  });
  it("preserves histories and updates surviving composition after a mistake", () => {
    start();
    kill("A");
    expect(
      container.querySelector(".offline .revealed-role")?.textContent,
    ).toBe("RIGHTY");
    expect(container.querySelector("table")?.textContent).toContain("T2");
    expect(container.querySelector("table")?.textContent).toContain("A → C");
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
    kill("C");
    advance(750);
    advance(59250);
    expect(container.querySelector(".results")).not.toBeNull();
  });
  it("reveals every identity in root mode, persists across levels, and resets on replay", () => {
    start();
    unlock();
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(3);
    expect(container.querySelectorAll(".rogue")).toHaveLength(1);
    expect(container.querySelector("table")?.textContent).not.toContain(
      "ENCRYPTED",
    );
    kill("C");
    advance(750);
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(4);
    advance(120000);
    expect(container.textContent).toContain("EXPLOITED RUN");
    expect(container.textContent).toContain("CRYPTOGRAPHER");
    expect(localStorage.getItem("best-root")).toBe("400");
    expect(localStorage.getItem("best-normal")).toBeNull();
    start();
    expect(container.querySelectorAll(".revealed-role")).toHaveLength(0);
    expect(container.textContent).toContain("02:00");
  });
  it("stores normal bests separately and saves achievements", () => {
    start();
    kill("C");
    advance(120000);
    expect(localStorage.getItem("best-normal")).toBe("400");
    expect(localStorage.getItem("best-root")).toBeNull();
    expect(JSON.parse(localStorage.getItem("achievements")!)).toContain(
      "ZERO CASUALTIES",
    );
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
  it("opens on every site visit, even for returning players", () => {
    expect(container.querySelector(".rules-modal")).not.toBeNull();
    expect(container.textContent).toContain("The lab is on lockdown.");
    click(".tour-next");
    expect(container.querySelectorAll(".tour-agent")).toHaveLength(3);
    expect(container.querySelector(".rules-library")).toBeNull();
    closeTour();
    localStorage.setItem("played", "true");
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<App />));
    expect(container.querySelector(".rules-modal")).not.toBeNull();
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
  it("offers an interactive deduction without changing the real session", () => {
    click(".tour-next");
    click(".tour-next");
    click('[aria-label="Example: disconnect X"]');
    expect(container.querySelector(".tour-caption")?.textContent).toContain(
      "ROGUE · +100",
    );
    expect(
      container.querySelector(".tour-agent.tour-offline")?.textContent,
    ).toContain("X");
    expect(container.querySelector(".game")).toBeNull();
    expect(localStorage.length).toBe(0);
  });
  it("explains an incorrect demo choice and lets the player retry", () => {
    click(".tour-next");
    click(".tour-next");
    click('[aria-label="Example: disconnect Y"]');
    expect(container.textContent).toContain("NON-ROGUE · −150");
    click(".tour-retry");
    expect(container.querySelectorAll(".tour-offline")).toHaveLength(0);
    click('[aria-label="Example: disconnect Z"]');
    expect(container.textContent).toContain("ROGUE · +100");
  });
  it("demonstrates neighbor updates while keeping the previous vote", () => {
    click(".tour-next");
    click(".tour-next");
    click(".tour-next");
    expect(container.querySelector(".tour-history tbody")?.textContent).toBe(
      "AB",
    );
    click(".tour-options button:last-child");
    expect(container.querySelector(".tour-history tbody")?.textContent).toBe(
      "ABC",
    );
    expect(container.querySelector(".tour-offline")?.textContent).toContain(
      "B",
    );
    click(".tour-options button:nth-child(2)");
    expect(container.querySelector(".tour-history tbody")?.textContent).toBe(
      "ACC",
    );
  });
  it("starts a clean timed session after the final tour step", () => {
    click(".tour-next");
    click(".tour-next");
    click(".tour-next");
    click(".tour-next");
    expect(container.textContent).toContain("Keep the lab alive.");
    click(".tour-next");
    expect(container.querySelector(".rules-modal")).toBeNull();
    expect(container.querySelector(".game")).not.toBeNull();
    expect(container.querySelector(".clock strong")?.textContent).toBe("02:00");
    expect(container.querySelector(".hud-number strong")?.textContent).toBe(
      "0000",
    );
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
  it("lists ROGUE first and removes redundant roster copy", () => {
    start();
    expect(container.querySelector(".role-row strong")?.textContent).toBe(
      "ROGUE",
    );
    expect(container.querySelector(".roster h2")).toBeNull();
    expect(container.querySelector(".rule-note")).toBeNull();
    expect(container.querySelector(".roster")?.textContent).not.toContain(
      "rogue identity",
    );
  });
});

describe("session modes", () => {
  const choose = (index: number) => {
    closeTour();
    click(`.mode-toggle button:nth-child(${index})`);
  };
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
      while (container.querySelector(".agent.rogue:not(.offline) .kill")) {
        click(".agent.rogue:not(.offline) .kill");
        if (container.querySelector(".results")) break;
        if (
          container
            .querySelector(".event")
            ?.textContent?.includes("CONTAINMENT")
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
