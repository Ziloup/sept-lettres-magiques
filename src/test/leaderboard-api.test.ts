import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/leaderboard";
import { listDailyScores, saveDailyScore } from "@/lib/leaderboard-db";

vi.mock("@/lib/leaderboard-db", () => ({
  listDailyScores: vi.fn(),
  saveDailyScore: vi.fn(),
}));

const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function") {
  throw new Error("Missing server handlers");
}
const getHandler = handlers.GET as unknown as (args: { request: Request }) => Promise<Response>;
const postHandler = handlers.POST as unknown as (args: { request: Request }) => Promise<Response>;

const entry = {
  playerId: "player-1",
  name: "Ada",
  language: "fr" as const,
  date: "2026-12-23",
  foundCount: 4,
  hintsUsed: 1,
  updatedAt: "2026-12-23T12:00:00.000Z",
};

const score = {
  playerId: "player-1",
  language: "fr",
  date: "2026-12-23",
  name: "Ada",
  foundCount: 4,
  hintsUsed: 1,
};

describe("leaderboard API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns daily entries", async () => {
    vi.mocked(listDailyScores).mockResolvedValue([entry]);
    const response = await getHandler({
      request: new Request("http://localhost/api/leaderboard?language=fr&date=2026-12-23"),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ entries: [entry] });
    expect(listDailyScores).toHaveBeenCalledWith("fr", "2026-12-23");
  });

  it("rejects invalid languages", async () => {
    const response = await getHandler({
      request: new Request("http://localhost/api/leaderboard?language=xx&date=2026-12-23"),
    });
    expect(response.status).toBe(400);
    expect(listDailyScores).not.toHaveBeenCalled();
  });

  it("saves a valid score", async () => {
    vi.mocked(saveDailyScore).mockResolvedValue(undefined);
    const response = await postHandler({
      request: new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(score),
      }),
    });

    expect(response.status).toBe(200);
    expect(saveDailyScore).toHaveBeenCalledWith(score);
  });

  it("rejects cross-origin writes", async () => {
    const response = await postHandler({
      request: new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { origin: "https://example.com", "content-type": "application/json" },
        body: JSON.stringify(score),
      }),
    });

    expect(response.status).toBe(403);
    expect(saveDailyScore).not.toHaveBeenCalled();
  });

  it("rejects null JSON bodies", async () => {
    const response = await postHandler({
      request: new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "null",
      }),
    });

    expect(response.status).toBe(400);
    expect(saveDailyScore).not.toHaveBeenCalled();
  });
});
