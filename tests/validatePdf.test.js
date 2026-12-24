import { describe, it, expect } from "vitest";
import { validatePdf, MAX_FILE_BYTES } from "@/lib/validatePdf";

const f = (over) => ({ name: "syllabus.pdf", type: "application/pdf", size: 1000, ...over });

describe("validatePdf", () => {
  it("accepts a normal PDF", () => expect(validatePdf(f())).toBeNull());
  it("accepts a PDF at exactly the limit", () => expect(validatePdf(f({ size: MAX_FILE_BYTES }))).toBeNull());
  it("accepts a .pdf name when the browser gives no type", () =>
    expect(validatePdf(f({ type: "" }))).toBeNull());
  it("rejects a missing file", () => expect(validatePdf(null)).toMatch(/choose/i));
  it("rejects a non-PDF type", () =>
    expect(validatePdf(f({ name: "a.png", type: "image/png" }))).toMatch(/isn't a PDF/));
  it("rejects a .pdf name with a wrong MIME type", () =>
    expect(validatePdf(f({ type: "text/plain" }))).toMatch(/isn't a PDF/));
  it("rejects an empty file", () => expect(validatePdf(f({ size: 0 }))).toMatch(/empty/i));
  it("rejects a file one byte over the limit", () =>
    expect(validatePdf(f({ size: MAX_FILE_BYTES + 1 }))).toMatch(/too large/i));
});
