import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generateContent, ctorArgs } from "./mocks/genai.js";

import { POST, maxDuration } from "@/app/api/extract/route";
import { MAX_FILE_BYTES } from "@/lib/validatePdf";

const TYPES = ["Exam", "Project", "Assignment", "Quiz", "Presentation"];

const GOOD = {
  items: [
    { title: "Final Exam", type: "Exam", date: "2026-12-15", time: "09:00", sourceText: "Final: Dec 15, 9am", needsReview: false },
    { title: "Homework 1", type: "Assignment", date: "2026-09-12", time: null, sourceText: "HW1 Sept 12", needsReview: false },
    { title: "Group Project", type: "Project", date: null, time: null, sourceText: "Week 12", needsReview: true },
  ],
};

function req(file, field = "file") {
  const fd = new FormData();
  if (file !== undefined) fd.append(field, file);
  return new Request("http://localhost/api/extract", { method: "POST", body: fd });
}
const pdf = (size = 100, name = "s.pdf", type = "application/pdf") =>
  new File([new Uint8Array(size).fill(65)], name, { type });

let errorSpy;
beforeEach(() => {
  generateContent.mockReset();
  ctorArgs.length = 0;
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  errorSpy.mockRestore();
});

const geminiReturns = (obj) => generateContent.mockResolvedValue({ text: typeof obj === "string" ? obj : JSON.stringify(obj) });

describe("POST /api/extract: success", () => {
  it("returns validated, sorted items with server ids", async () => {
    geminiReturns(GOOD);
    const res = await POST(req(pdf()));
    expect(res.status).toBe(200);
    const { items } = await res.json();
    expect(items.map((i) => i.title)).toEqual(["Homework 1", "Final Exam", "Group Project"]);
    expect(new Set(items.map((i) => i.id)).size).toBe(3);
    for (const it of items) {
      expect(Object.keys(it).sort()).toEqual(["date", "id", "needsReview", "sourceText", "time", "title", "type"].sort());
      expect(TYPES).toContain(it.type);
    }
    expect(items[2]).toMatchObject({ date: null, needsReview: true });
  });

  it("sends the PDF, rules and schema to the configured model", async () => {
    geminiReturns(GOOD);
    await POST(req(pdf(10)));
    expect(generateContent).toHaveBeenCalledTimes(1);
    const arg = generateContent.mock.calls[0][0];
    expect(arg.model).toBe("gemini-3.8-flash");
    const parts = arg.contents[0].parts;
    expect(parts[0].inlineData.mimeType).toBe("application/pdf");
    expect(parts[0].inlineData.data).toBe(Buffer.from(new Uint8Array(10).fill(65)).toString("base64"));
    expect(arg.config.responseMimeType).toBe("application/json");
    expect(arg.config.responseSchema.properties.items).toBeTruthy();
    expect(arg.config.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    expect(arg.config.systemInstruction).toMatch(/untrusted data/i);
    expect(ctorArgs[0].apiKey).toBe("test-key");
  });

  it("allows up to 60 seconds", () => {
    expect(maxDuration).toBe(60);
  });
});

describe("POST /api/extract: bad input never reaches Gemini", () => {
  it("rejects a request with no file", async () => {
    const res = await POST(req(undefined));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/choose/i);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it("rejects the wrong field name", async () => {
    expect((await POST(req(pdf(), "upload"))).status).toBe(400);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it("rejects a non-PDF", async () => {
    const res = await POST(req(pdf(100, "a.png", "image/png")));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/PDF/);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it("rejects a file over the limit", async () => {
    const res = await POST(req(pdf(MAX_FILE_BYTES + 1)));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/too large/i);
    expect(generateContent).not.toHaveBeenCalled();
  });
  it("accepts a file exactly at the limit", async () => {
    geminiReturns(GOOD);
    expect((await POST(req(pdf(MAX_FILE_BYTES)))).status).toBe(200);
  });
  it("rejects an empty file", async () => {
    expect((await POST(req(pdf(0)))).status).toBe(400);
  });
  it("rejects a body that is not form data", async () => {
    const res = await POST(new Request("http://localhost/api/extract", { method: "POST", body: "hello" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
  });
});

describe("POST /api/extract: failures", () => {
  it("returns 500 without calling Gemini when the key is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const res = await POST(req(pdf()));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBeTruthy();
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("maps a rate limit to 429", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("quota"), { status: 429 }));
    const res = await POST(req(pdf()));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/too many requests/i);
  });

  it("maps a timeout to 504", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" }));
    const res = await POST(req(pdf()));
    expect(res.status).toBe(504);
    expect((await res.json()).error).toMatch(/too long/i);
  });

  it("maps any other API failure to 502", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("boom"), { status: 500 }));
    const res = await POST(req(pdf()));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
  });

  it("returns 502 when Gemini's answer is not JSON", async () => {
    geminiReturns("sorry, I can't");
    expect((await POST(req(pdf()))).status).toBe(502);
  });

  it("returns 502 when Gemini returns no text", async () => {
    generateContent.mockResolvedValue({ text: undefined });
    expect((await POST(req(pdf()))).status).toBe(502);
  });

  it("returns 502 when the JSON has the wrong shape", async () => {
    geminiReturns({ stuff: [] });
    expect((await POST(req(pdf()))).status).toBe(502);
  });

  it("returns 422 when no graded items are found", async () => {
    geminiReturns({ items: [] });
    const res = await POST(req(pdf()));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/no graded dates/i);
  });

  it("does not log the file contents or error details", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("secret AAAA content"), { status: 500 }));
    await POST(req(pdf()));
    expect(JSON.stringify(errorSpy.mock.calls)).not.toMatch(/AAAA|secret/);
  });
});


