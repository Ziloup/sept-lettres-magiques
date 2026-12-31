import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { fetchDailyEntries, type LeaderboardEntry } from "@/lib/leaderboard";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const cachedEntry: LeaderboardEntry = {
  playerId: "other-player",
  name: "Grace",
  language: "fr",
  date: "2026-12-26",
  foundCount: 3,
  hintsUsed: 0,
  updatedAt: "2026-12-26T12:00:00.000Z",
};

describe("LeaderboardPanel", () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows cached scores while a score write is still pending", async () => {
    let resolvePost!: (response: Response) => void;
    const postResponse = new Promise<Response>((resolve) => {
      resolvePost = resolve;
    });
    const fetchMock = vi.fn((input: unknown, init?: RequestInit) => {
      if (init?.method === "POST") return postResponse;
      return Promise.resolve(jsonResponse({ entries: [cachedEntry] }));
    });
    vi.stubGlobal("fetch", fetchMock);
    await fetchDailyEntries("fr", cachedEntry.date);
    localStorage.setItem("roue:player:v1", "player-1");
    localStorage.setItem("roue:player:v1:name", "Ada");

    render(<LeaderboardPanel language="fr" date={cachedEntry.date} foundCount={4} hintsUsed={1} />);

    expect(screen.getByText("Grace")).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leaderboard",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(screen.getByText("Grace")).toBeInTheDocument();

    await act(async () => {
      resolvePost(jsonResponse({ ok: true }));
      await postResponse;
    });
    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(await screen.findByText(/1 indice/)).toBeInTheDocument();
  });
});
