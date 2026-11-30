import { describe, expect, it } from "vitest";
import { checkRateLimit } from "./rate-limit";

describe("checkRateLimit", () => {
  it("allows up to the limit, then blocks", () => {
    const store = new Map<string, number[]>();
    expect(checkRateLimit(store, "k", 0, 3, 1000)).toBe(true);
    expect(checkRateLimit(store, "k", 100, 3, 1000)).toBe(true);
    expect(checkRateLimit(store, "k", 200, 3, 1000)).toBe(true);
    expect(checkRateLimit(store, "k", 300, 3, 1000)).toBe(false);
  });

  it("frees slots as the window slides", () => {
    const store = new Map<string, number[]>();
    checkRateLimit(store, "k", 0, 2, 1000);
    checkRateLimit(store, "k", 100, 2, 1000);
    expect(checkRateLimit(store, "k", 500, 2, 1000)).toBe(false);
    expect(checkRateLimit(store, "k", 1100, 2, 1000)).toBe(true);
  });

  it("tracks keys independently", () => {
    const store = new Map<string, number[]>();
    checkRateLimit(store, "a", 0, 1, 1000);
    expect(checkRateLimit(store, "a", 10, 1, 1000)).toBe(false);
    expect(checkRateLimit(store, "b", 10, 1, 1000)).toBe(true);
  });

  it("does not record blocked hits", () => {
    const store = new Map<string, number[]>();
    checkRateLimit(store, "k", 0, 1, 1000);
    expect(checkRateLimit(store, "k", 500, 1, 1000)).toBe(false);
    // The blocked hit at t=500 must not extend the lockout past t=1000.
    expect(checkRateLimit(store, "k", 1001, 1, 1000)).toBe(true);
  });
});
