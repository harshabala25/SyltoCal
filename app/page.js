"use client";

import { useState } from "react";
import { validatePdf } from "@/lib/validatePdf";
import { ITEM_TYPES, initItems, updateItem, toggleItem, deleteItem, addItem, exportableItems } from "@/lib/items";
import { buildIcs } from "@/lib/ics";
import { readExtractResponse, NETWORK_ERROR } from "@/lib/api";

const field =
  "rounded border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700";

export default function Home() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(false);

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
    setItems(null);
    setFile(picked);
  }

  async function handleExtract() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    setItems(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body });
      const result = await readExtractResponse(res);
      if (result.error) setError(result.error);
      else setItems(initItems(result.items));
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    const ics = buildIcs(exportableItems(items));
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "syllabus.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  const exportCount = items ? exportableItems(items).length : 0;
  const edit = (id, patch) => setItems((cur) => updateItem(cur, id, patch));

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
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
          disabled={loading}
          className="block w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 rounded border border-zinc-300 p-2 text-sm dark:border-zinc-700"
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

      {file && (
        <button
          onClick={handleExtract}
          disabled={loading}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {loading ? "Extracting..." : "Extract dates"}
        </button>
      )}

      {loading && (
        <div role="status" className="flex items-center gap-3 rounded bg-zinc-100 p-3 text-sm dark:bg-zinc-900">
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-transparent"
          />
          Reading your syllabus. This can take up to a minute.
        </div>
      )}

      {items && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Review dates</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Checked items with a date will be exported. Items without a date can&apos;t be checked until you add one.
          </p>

          {items.length === 0 && <p className="text-sm">No items. Add one below.</p>}

          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex flex-col gap-2 rounded border p-3 ${
                  item.needsReview
                    ? "border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`Include ${item.title}`}
                    checked={item.checked}
                    disabled={item.date === null}
                    onChange={() => setItems((cur) => toggleItem(cur, item.id))}
                  />
                  <input
                    aria-label="Title"
                    value={item.title}
                    onChange={(e) => edit(item.id, { title: e.target.value })}
                    className={`${field} min-w-0 flex-1`}
                  />
                  <button
                    onClick={() => setItems((cur) => deleteItem(cur, item.id))}
                    className="rounded px-2 py-1 text-sm text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950"
                    aria-label={`Delete ${item.title}`}
                  >
                    Delete
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Type"
                    value={item.type}
                    onChange={(e) => edit(item.id, { type: e.target.value })}
                    className={field}
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t} className="text-black">
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label="Date"
                    value={item.date ?? ""}
                    onChange={(e) => edit(item.id, { date: e.target.value || null })}
                    className={field}
                  />
                  <input
                    type="time"
                    aria-label="Time"
                    value={item.time ?? ""}
                    onChange={(e) => edit(item.id, { time: e.target.value || null })}
                    className={field}
                  />
                </div>

                {item.needsReview && (
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    Needs review: the date is missing or uncertain.
                  </p>
                )}
                {item.sourceText && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    From syllabus: &ldquo;{item.sourceText}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>

          <button
            onClick={() => setItems((cur) => addItem(cur, crypto.randomUUID()))}
            className="self-start rounded border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
          >
            Add item
          </button>

          <button
            onClick={handleDownload}
            disabled={exportCount === 0}
            className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            Download calendar (.ics) &middot; {exportCount} {exportCount === 1 ? "event" : "events"}
          </button>
        </section>
      )}
    </main>
  );
}


