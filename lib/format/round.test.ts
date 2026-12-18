import { describe, expect, it } from "vitest";
import { displayedAverage, roundHalfAway } from "./round";

describe("rounding rule (#22)", () => {
  it("rounds half away from zero", () => {
    expect(roundHalfAway(1.005)).toBe(1.01);
    expect(roundHalfAway(-1.005)).toBe(-1.01);
    expect(roundHalfAway(0.004)).toBe(0);
  });
  it("averages the displayed values so the group reconciles with its tiles", () => {
    // Tiles show +1.13%, −0.04%, −1.15%: average −0.02%, not −0.03%.
    expect(displayedAverage([1.1349, -0.0449, -1.1549])).toBe(-0.02);
  });
});
