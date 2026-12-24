import { describe, it, expect } from "vitest";
import { buildIcs, escapeText, foldLine } from "@/lib/ics";

const NOW = new Date(Date.UTC(2026, 8, 1, 12, 34, 56));
const item = (over) => ({ id: "id1", title: "Midterm", type: "Exam", date: "2026-10-20", time: null, sourceText: "", needsReview: false, ...over });
const lines = (ics) => ics.split("\r\n");

describe("buildIcs", () => {
  it("wraps events in a calendar and uses CRLF only", () => {
    const ics = buildIcs([item()], NOW);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("makes an all-day event ending the next day", () => {
    const l = lines(buildIcs([item()], NOW));
    expect(l).toContain("DTSTART;VALUE=DATE:20261020");
    expect(l).toContain("DTEND;VALUE=DATE:20261021");
  });

  it("rolls an all-day end over a month, year and leap day", () => {
    expect(lines(buildIcs([item({ date: "2026-10-31" })], NOW))).toContain("DTEND;VALUE=DATE:20261101");
    expect(lines(buildIcs([item({ date: "2026-12-31" })], NOW))).toContain("DTEND;VALUE=DATE:20270101");
    expect(lines(buildIcs([item({ date: "2028-02-28" })], NOW))).toContain("DTEND;VALUE=DATE:20280229");
    expect(lines(buildIcs([item({ date: "2026-02-28" })], NOW))).toContain("DTEND;VALUE=DATE:20260301");
  });

  it("makes a timed event of one hour in floating time (no Z)", () => {
    const l = lines(buildIcs([item({ time: "14:00" })], NOW));
    expect(l).toContain("DTSTART:20261020T140000");
    expect(l).toContain("DTEND:20261020T150000");
  });

  it("rolls a late timed event into the next day", () => {
    const l = lines(buildIcs([item({ time: "23:30" })], NOW));
    expect(l).toContain("DTSTART:20261020T233000");
    expect(l).toContain("DTEND:20261021T003000");
  });

  it("includes a unique UID per event and a UTC DTSTAMP", () => {
    const ics = buildIcs([item({ id: "a" }), item({ id: "b" })], NOW);
    const uids = lines(ics).filter((x) => x.startsWith("UID:"));
    expect(uids).toEqual(["UID:a@syltocal", "UID:b@syltocal"]);
    expect(lines(ics).filter((x) => x === "DTSTAMP:20260901T123456Z")).toHaveLength(2);
  });

  it("escapes special characters in the title", () => {
    const l = lines(buildIcs([item({ title: "Quiz 1, 2; a\\b\nnext" })], NOW));
    expect(l).toContain("SUMMARY:Quiz 1\\, 2\\; a\\\\b\\nnext");
  });

  it("skips undated items and returns an empty calendar for none", () => {
    const ics = buildIcs([item({ date: null })], NOW);
    expect(ics).not.toContain("BEGIN:VEVENT");
    expect(buildIcs([], NOW)).not.toContain("BEGIN:VEVENT");
  });

  it("folds long lines to at most 75 octets", () => {
    const ics = buildIcs([item({ title: "x".repeat(300) })], NOW);
    for (const l of lines(ics)) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe("escapeText", () => {
  it("escapes backslash, semicolon, comma and newlines", () => {
    expect(escapeText("a\\b;c,d\r\ne\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });
});

describe("foldLine", () => {
  it("leaves short lines alone", () => expect(foldLine("SUMMARY:Hi")).toBe("SUMMARY:Hi"));

  it("unfolds back to the original line", () => {
    const long = "SUMMARY:" + "abc".repeat(100);
    const folded = foldLine(long);
    expect(folded.split("\r\n").slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });

  it("never splits a multi-byte character", () => {
    const long = "SUMMARY:" + "é".repeat(80) + "😀".repeat(30);
    const folded = foldLine(long);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
  });
});
