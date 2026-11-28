import { describe, expect, it } from "vitest";
import { visibleRange } from "@sabzineh/ui";

/**
 * Phase 6: windowing math behind the DataTable's virtualized mode.
 */
describe("visibleRange", () => {
  const virtual = { rowHeight: 50, height: 300, overscan: 2 };

  it("renders the first viewport plus overscan at scroll top", () => {
    expect(visibleRange(100, 0, virtual)).toEqual({ start: 0, end: 8 });
  });

  it("slides the window with the scroll offset", () => {
    // 1000px down = row 20; overscan pulls the start back to 18 and
    // the end covers (1000+300)/50 = 26 rows + 2 overscan.
    expect(visibleRange(100, 1000, virtual)).toEqual({ start: 18, end: 28 });
  });

  it("clamps the end at the row count", () => {
    const range = visibleRange(25, 1000, virtual);
    expect(range.end).toBe(25);
    expect(range.start).toBeLessThan(range.end);
  });

  it("handles an empty table", () => {
    expect(visibleRange(0, 0, virtual)).toEqual({ start: 0, end: 0 });
  });
});
