import { describe, expect, it } from "vitest";
import { FUZZY_THRESHOLD, scoreSearchMatch, trigramSimilarity } from "./search-rank";

describe("trigramSimilarity", () => {
  it("is 1 for identical strings and 0 for disjoint ones", () => {
    expect(trigramSimilarity("عسل", "عسل")).toBe(1);
    expect(trigramSimilarity("عسل", "xyz")).toBe(0);
  });

  it("stays high for a one-letter typo", () => {
    expect(trigramSimilarity("عسل طبیعی", "عسل طبعی")).toBeGreaterThan(0.5);
  });
});

describe("scoreSearchMatch", () => {
  const honey = { title: "عسل طبیعی کوهی", description: "عسل خام از کندوهای البرز", shopName: "باغ سبز کرج" };

  it("scores a title substring highest, then shop name, then description", () => {
    expect(scoreSearchMatch("عسل طبیعی", honey)).toBeGreaterThan(0.9);
    expect(scoreSearchMatch("باغ سبز", honey)).toBe(0.85);
    expect(scoreSearchMatch("کندوهای", honey)).toBe(0.75);
  });

  it("still matches with a typo, below any substring hit", () => {
    const fuzzy = scoreSearchMatch("عسل طبعی", honey);
    expect(fuzzy).toBeGreaterThan(0);
    expect(fuzzy).toBeLessThan(0.75);
  });

  it("returns 0 for unrelated queries and empty input", () => {
    expect(scoreSearchMatch("پیتزا", honey)).toBe(0);
    expect(scoreSearchMatch("  ", honey)).toBe(0);
    expect(FUZZY_THRESHOLD).toBeGreaterThan(0);
  });
});
