import { describe, it, expect } from "vitest";
import { POST } from "@/app/api/extract/route";
import { MAX_FILE_BYTES } from "@/lib/validatePdf";

const TYPES = ["Exam", "Project", "Assignment", "Quiz", "Presentation"];

function req(file, field = "file") {
  const fd = new FormData();
  if (file !== undefined) fd.append(field, file);
  return new Request("http://localhost/api/extract", { method: "POST", body: fd });
}
const pdf = (size = 100, name = "s.pdf", type = "application/pdf") =>
  new File([new Uint8Array(size)], name, { type });

describe("POST /api/extract", () => {
  it("returns sample items for a valid PDF", async () => {
    const res = await POST(req(pdf()));
    expect(res.status).toBe(200);
    const { items } = await res.json();
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) {
      expect(Object.keys(it).sort()).toEqual(
        ["date", "id", "needsReview", "sourceText", "time", "title", "type"].sort()
      );
      expect(typeof it.id).toBe("string");
      expect(TYPES).toContain(it.type);
      expect(it.date === null || /^\d{4}-\d{2}-\d{2}$/.test(it.date)).toBe(true);
      expect(it.time === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(it.time)).toBe(true);
    }
  });

  it("assigns unique ids", async () => {
    const { items } = await (await POST(req(pdf()))).json();
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });

  it("sorts by date with undated items last", async () => {
    const { items } = await (await POST(req(pdf()))).json();
    const dated = items.filter((i) => i.date !== null);
    const firstUndated = items.findIndex((i) => i.date === null);
    expect(firstUndated).toBeGreaterThan(-1);
    expect(items.slice(firstUndated).every((i) => i.date === null)).toBe(true);
    const dates = dated.map((i) => i.date);
    expect(dates).toEqual([...dates].sort());
  });

  it("flags undated items as needing review", async () => {
    const { items } = await (await POST(req(pdf()))).json();
    expect(items.filter((i) => i.date === null).every((i) => i.needsReview)).toBe(true);
  });

  it("rejects a request with no file", async () => {
    const res = await POST(req(undefined));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/choose/i);
  });

  it("rejects a file sent under the wrong field name", async () => {
    expect((await POST(req(pdf(), "upload"))).status).toBe(400);
  });

  it("rejects a non-PDF", async () => {
    const res = await POST(req(pdf(100, "a.png", "image/png")));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/PDF/);
  });

  it("rejects a file over the size limit", async () => {
    const res = await POST(req(pdf(MAX_FILE_BYTES + 1)));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/too large/i);
  });

  it("accepts a file exactly at the limit", async () => {
    expect((await POST(req(pdf(MAX_FILE_BYTES)))).status).toBe(200);
  });

  it("rejects an empty file", async () => {
    expect((await POST(req(pdf(0)))).status).toBe(400);
  });

  it("rejects a body that is not form data", async () => {
    const r = new Request("http://localhost/api/extract", { method: "POST", body: "hello" });
    const res = await POST(r);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
  });
});
