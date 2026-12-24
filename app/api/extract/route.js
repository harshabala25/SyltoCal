import { GoogleGenAI } from "@google/genai";
import { validatePdf } from "@/lib/validatePdf";
import { MODEL, SYSTEM_INSTRUCTION, USER_PROMPT, RESPONSE_SCHEMA, parseItems } from "@/lib/extract";

export const maxDuration = 60;

const REQUEST_TIMEOUT_MS = 50_000;

function errorResponse(message, status) {
  return Response.json({ error: message }, { status });
}

function isTimeout(err) {
  return err?.name === "AbortError" || err?.name === "TimeoutError" || /timed? ?out|deadline/i.test(err?.message ?? "");
}

export async function POST(request) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Could not read the upload. Please try again.", 400);
  }

  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return errorResponse("Please choose a PDF file.", 400);
  }

  const problem = validatePdf(file);
  if (problem) return errorResponse(problem, 400);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return errorResponse("The server isn't set up to read syllabi yet. Please try again later.", 500);
  }

  let text;
  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: REQUEST_TIMEOUT_MS } });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: "application/pdf", data } }, { text: USER_PROMPT }] }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0,
        // Reading dates doesn't need much reasoning; the default (medium) is slower.
        thinkingConfig: { thinkingLevel: "LOW" },
      },
    });
    text = response.text;
  } catch (err) {
    // Log only the kind of failure, never the file or its contents.
    console.error("Gemini request failed:", err?.status ?? err?.name ?? "unknown");
    if (err?.status === 429) {
      return errorResponse("Too many requests right now. Please wait a minute and try again.", 429);
    }
    if (isTimeout(err)) {
      return errorResponse("Reading the syllabus took too long. Please try again.", 504);
    }
    return errorResponse("Could not read the syllabus. Please try again.", 502);
  }

  const items = text ? parseItems(text) : null;
  if (!items) {
    return errorResponse("Could not understand the result from the syllabus reader. Please try again.", 502);
  }
  if (items.length === 0) {
    return errorResponse("No graded dates were found in this syllabus.", 422);
  }

  return Response.json({ items });
}

