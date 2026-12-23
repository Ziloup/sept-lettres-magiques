import { describe, expect, it } from "vitest";
import { dateKey, previousDates, shiftDate } from "@/lib/dates";

describe("dates", () => {
  it("uses local calendar date keys", () => {
    expect(dateKey(new Date(2026, 0, 31, 12))).toBe("2026-01-31");
  });

  it("moves across month boundaries", () => {
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDate("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("returns the previous ten dates in reverse order", () => {
    expect(previousDates("2026-12-23", 3)).toEqual(["2026-12-22", "2026-12-21", "2026-12-20"]);
  });
});
