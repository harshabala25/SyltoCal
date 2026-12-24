import { describe, it, expect } from "vitest";
import { parseItems } from "@/lib/extract";

const one = (over) => JSON.stringify({ items: [{ title: "Exam", type: "Exam", date: "2026-10-01", time: "09:00", sourceText: "x", needsReview: false, ...over }] });

describe("parseItems", () => {
  it("returns null for non-JSON or the wrong shape", () => {
    expect(parseItems("nope")).toBeNull();
    expect(parseItems("{}")).toBeNull();
    expect(parseItems('{"items":"x"}')).toBeNull();
    expect(parseItems("null")).toBeNull();
  });

  it("keeps a clean item as is", () => {
    const [it] = parseItems(one());
    expect(it).toMatchObject({ title: "Exam", type: "Exam", date: "2026-10-01", time: "09:00", needsReview: false });
  });

  it("turns an impossible date into null and flags it", () => {
    for (const date of ["2026-02-30", "2026-13-01", "Oct 1", "2026-1-5", "", 5, undefined]) {
      const [it] = parseItems(one({ date }));
      expect(it.date).toBeNull();
      expect(it.needsReview).toBe(true);
    }
  });

  it("accepts a real leap day and rejects a fake one", () => {
    expect(parseItems(one({ date: "2028-02-29" }))[0].date).toBe("2028-02-29");
    expect(parseItems(one({ date: "2026-02-29" }))[0].date).toBeNull();
  });

  it("drops a malformed time and a time without a date", () => {
    expect(parseItems(one({ time: "9am" }))[0].time).toBeNull();
    expect(parseItems(one({ time: "25:00" }))[0].time).toBeNull();
    expect(parseItems(one({ date: null, time: "09:00" }))[0].time).toBeNull();
  });

  it("falls back to Assignment for an unknown type", () => {
    expect(parseItems(one({ type: "Lab" }))[0].type).toBe("Assignment");
  });

  it("keeps needsReview true when Gemini says so", () => {
    expect(parseItems(one({ needsReview: true }))[0].needsReview).toBe(true);
  });

  it("skips items with no title and tolerates junk entries", () => {
    const text = JSON.stringify({ items: [null, 5, { title: "  " }, { type: "Exam" }, { title: "Ok", type: "Quiz", date: null, time: null, sourceText: "s", needsReview: true }] });
    expect(parseItems(text).map((i) => i.title)).toEqual(["Ok"]);
  });

  it("sorts by date then time with undated last, and gives unique ids", () => {
    const text = JSON.stringify({
      items: [
        { title: "U", type: "Exam", date: null, time: null, sourceText: "", needsReview: true },
        { title: "B", type: "Exam", date: "2026-10-02", time: null, sourceText: "", needsReview: false },
        { title: "A2", type: "Exam", date: "2026-10-01", time: "15:00", sourceText: "", needsReview: false },
        { title: "A1", type: "Exam", date: "2026-10-01", time: "09:00", sourceText: "", needsReview: false },
      ],
    });
    const items = parseItems(text);
    expect(items.map((i) => i.title)).toEqual(["A1", "A2", "B", "U"]);
    expect(new Set(items.map((i) => i.id)).size).toBe(4);
  });

  it("returns an empty array for an empty list", () => {
    expect(parseItems('{"items":[]}')).toEqual([]);
  });
});
