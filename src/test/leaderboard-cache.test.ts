import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchDailyEntries, postDailyScore, type LeaderboardEntry } from "@/lib/leaderboard";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function entry(date: string): LeaderboardEntry {
  return {
    playerId: "other-player",
    name: "Grace",
    language: "fr",
    date,
    foundCount: 3,
    hintsUsed: 0,
    updatedAt: "2026-12-23T12:00:00.000Z",
  };
}

describe("leaderboard cache", () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reuses a fresh read and forces a refresh when requested", async () => {
    const date = "2026-12-23";
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => jsonResponse({ entries: [entry(date)] }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchDailyEntries("fr", date);
    await fetchDailyEntries("fr", date);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await fetchDailyEntries("fr", date, { force: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("updates the cached player after a score write without another read", async () => {
    const date = "2026-12-24";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ entries: [] }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchDailyEntries("fr", date);
    await postDailyScore({
      language: "fr",
      date,
      name: "Ada",
      foundCount: 4,
      hintsUsed: 1,
    });
    const entries = await fetchDailyEntries("fr", date);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ name: "Ada", foundCount: 4, hintsUsed: 1 });
  });

  it("refreshes the cache after five minutes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
    const date = "2026-12-25";
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse({ entries: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchDailyEntries("fr", date);
    vi.setSystemTime(new Date("2026-12-25T12:04:59Z"));
    await fetchDailyEntries("fr", date);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-12-25T12:05:00Z"));
    await fetchDailyEntries("fr", date);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
