import { describe, it, expect } from "vitest";
import { readExtractResponse, NETWORK_ERROR } from "@/lib/api";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const html = (status) => new Response("<html>Gateway Timeout</html>", { status, headers: { "content-type": "text/html" } });

describe("readExtractResponse", () => {
  it("returns items on success", async () => {
    expect(await readExtractResponse(json({ items: [{ id: "1" }] }))).toEqual({ items: [{ id: "1" }] });
  });

  it("accepts an empty items array from a 200", async () => {
    expect(await readExtractResponse(json({ items: [] }))).toEqual({ items: [] });
  });

  it("rejects a 200 that has no items array", async () => {
    expect((await readExtractResponse(json({ ok: true }))).error).toMatch(/unexpected/i);
    expect((await readExtractResponse(new Response("not json", { status: 200 }))).error).toMatch(/unexpected/i);
  });

  it("uses the server's own error message", async () => {
    expect(await readExtractResponse(json({ error: "No graded dates were found in this syllabus." }, 422))).toEqual({
      error: "No graded dates were found in this syllabus.",
    });
  });

  it("explains a non-JSON timeout from the host", async () => {
    expect((await readExtractResponse(html(504))).error).toMatch(/too long/i);
    expect((await readExtractResponse(html(408))).error).toMatch(/too long/i);
  });

  it("explains a non-JSON 413 from the host", async () => {
    expect((await readExtractResponse(html(413))).error).toMatch(/too large/i);
  });

  it("explains a non-JSON rate limit", async () => {
    expect((await readExtractResponse(html(429))).error).toMatch(/too many requests/i);
  });

  it("falls back to a generic message for other failures", async () => {
    expect((await readExtractResponse(html(500))).error).toMatch(/something went wrong/i);
    expect((await readExtractResponse(json({}, 502))).error).toMatch(/something went wrong/i);
    expect((await readExtractResponse(json({ error: "" }, 502))).error).toMatch(/something went wrong/i);
  });

  it("has a readable network error", () => {
    expect(NETWORK_ERROR).toMatch(/connection/i);
  });
});
