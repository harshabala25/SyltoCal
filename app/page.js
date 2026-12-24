"use client";

import { useState } from "react";
import { validatePdf } from "@/lib/validatePdf";

export default function Home() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);

  function handleChange(e) {
    const picked = e.target.files?.[0] ?? null;
    const problem = picked ? validatePdf(picked) : null;
    if (problem) {
      setFile(null);
      setError(problem);
      e.target.value = "";
      return;
    }
    setError(null);
    setFile(picked);
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Syllabus to Calendar</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Upload one PDF syllabus (up to 4 MB) to pull out exams, projects and assignments.
        </p>
      </div>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Syllabus PDF
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleChange}
          className="block w-full cursor-pointer rounded border border-zinc-300 p-2 text-sm dark:border-zinc-700"
        />
      </label>

      {error && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {file && (
        <p className="rounded bg-zinc-100 p-3 text-sm dark:bg-zinc-900">
          Selected: <span className="font-medium">{file.name}</span> ({(file.size / 1_000_000).toFixed(2)} MB)
        </p>
      )}
    </main>
  );
}
