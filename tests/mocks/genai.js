import { vi } from "vitest";

// Test stand-in for @google/genai (see vitest.config.mjs). Tests never call the real API.
export const generateContent = vi.fn();
export const ctorArgs = [];

export class GoogleGenAI {
  constructor(opts) {
    ctorArgs.push(opts);
    this.models = { generateContent };
  }
}
