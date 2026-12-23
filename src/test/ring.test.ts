import { describe, expect, it } from "vitest";
import { arcPath, ringSegment } from "@/lib/ring";

describe("progress ring geometry", () => {
  it("starts at twelve o'clock and proceeds clockwise", () => {
    expect(arcPath(-90, 0)).toBe("M 50 2 A 48 48 0 0 1 98 50");
    expect(arcPath(0, 90)).toBe("M 98 50 A 48 48 0 0 1 50 98");
  });

  it("places the first segment at the top and the next at the right", () => {
    expect(ringSegment(0, 4)).toMatch(/^M 50 2 /);
    expect(ringSegment(1, 4)).toMatch(/^M 98 50 /);
  });
});
