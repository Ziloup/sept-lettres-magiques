import { beforeEach, describe, expect, it } from "vitest";
import { getDailyEntries, saveDailyScore, setPlayerName } from "@/lib/leaderboard";

describe("daily leaderboard", () => {
  beforeEach(() => localStorage.clear());

  it("keeps scores separate by language and date", () => {
    saveDailyScore({ language: "fr", date: "2026-12-23", name: "Ada", foundCount: 4 });
    saveDailyScore({ language: "en", date: "2026-12-23", name: "Ada", foundCount: 7 });
    saveDailyScore({ language: "fr", date: "2026-12-22", name: "Ada", foundCount: 9 });

    expect(getDailyEntries("fr", "2026-12-23")[0]?.foundCount).toBe(4);
    expect(getDailyEntries("en", "2026-12-23")[0]?.foundCount).toBe(7);
    expect(getDailyEntries("fr", "2026-12-22")[0]?.foundCount).toBe(9);
  });

  it("ranks players by most words while retaining their index count", () => {
    localStorage.setItem("roue:player:v1", "player-1");
    setPlayerName("Ada");
    saveDailyScore({
      language: "fr",
      date: "2026-12-23",
      name: "Ada",
      foundCount: 5,
      hintsUsed: 6,
    });
    localStorage.setItem("roue:player:v1", "player-2");
    setPlayerName("Grace");
    saveDailyScore({
      language: "fr",
      date: "2026-12-23",
      name: "Grace",
      foundCount: 4,
      hintsUsed: 0,
    });

    expect(getDailyEntries("fr", "2026-12-23").map((entry) => entry.name)).toEqual([
      "Ada",
      "Grace",
    ]);
    expect(getDailyEntries("fr", "2026-12-23")[0]?.hintsUsed).toBe(6);
  });

  it("updates the same player instead of duplicating them", () => {
    setPlayerName("Ada");
    saveDailyScore({
      language: "fr",
      date: "2026-12-23",
      name: "Ada",
      foundCount: 2,
      hintsUsed: 1,
    });
    saveDailyScore({
      language: "fr",
      date: "2026-12-23",
      name: "Ada",
      foundCount: 5,
      hintsUsed: 2,
    });

    expect(getDailyEntries("fr", "2026-12-23")).toHaveLength(1);
    expect(getDailyEntries("fr", "2026-12-23")[0]?.foundCount).toBe(5);
    expect(getDailyEntries("fr", "2026-12-23")[0]?.hintsUsed).toBe(2);
  });
});
