"use client";

import { useState } from "react";
import { validatePdf } from "@/lib/validatePdf";
import { ITEM_TYPES, initItems, updateItem, toggleItem, deleteItem, addItem, exportableItems } from "@/lib/items";
import { buildIcs } from "@/lib/ics";
import { readExtractResponse, NETWORK_ERROR } from "@/lib/api";

const input =
  "h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 sm:h-10";

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-zinc-950";

const secondaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800";

const card = "rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900";

// Full class names so Tailwind can see them.
const TYPE_STYLES = {
  Exam: { stripe: "border-l-rose-500", badge: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
  Quiz: { stripe: "border-l-sky-500", badge: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  Assignment: { stripe: "border-l-indigo-500", badge: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300" },
  Project: { stripe: "border-l-emerald-500", badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  Presentation: { stripe: "border-l-violet-500", badge: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300" },
};

function Icon({ path, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {path}
    </svg>
  );
}

const icons = {
  calendar: <><rect x="3" y="4.5" width="18" height="16" rx="3" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" /></>,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  download: <><path d="M12 4v12M7 11l5 5 5-5" /><path d="M4 18v1.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V18" /></>,
  warning: <><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.5v.01" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></>,
};

function Spinner({ className = "h-4 w-4" }) {
  return <span aria-hidden="true" className={`${className} inline-block animate-spin rounded-full border-2 border-current border-t-transparent`} />;
}

function Steps({ current }) {
  const steps = ["Upload", "Review", "Download"];
  return (
    <ol className="flex items-center justify-center gap-2 text-xs font-medium sm:gap-3 sm:text-sm" aria-label="Progress">
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                state === "todo"
                  ? "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                  : "bg-indigo-600 text-white"
              }`}
            >
              {state === "done" ? "✓" : n}
            </span>
            <span className={state === "todo" ? "text-zinc-500 dark:text-zinc-400" : ""}>{label}</span>
            {n < steps.length && <span className="h-px w-5 bg-zinc-300 sm:w-10 dark:bg-zinc-700" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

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
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
        <header className="flex flex-col items-center gap-4 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
            <Icon path={icons.calendar} className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Syllabus to Calendar</h1>
            <p className="mx-auto mt-2 max-w-md text-balance text-zinc-600 dark:text-zinc-400">
              Turn a PDF syllabus into calendar events. Upload it, check the dates, then add them to Google, Apple or Outlook.
            </p>
          </div>
          <Steps current={items ? 2 : 1} />
        </header>

        <section className={`${card} p-4 sm:p-6`}>
          <label
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
              loading
                ? "cursor-not-allowed opacity-60"
                : "border-zinc-300 hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-zinc-700 dark:hover:bg-indigo-950/20"
            } ${file ? "border-indigo-300 bg-indigo-50/40 dark:border-indigo-800 dark:bg-indigo-950/20" : ""}`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
              <Icon path={file ? icons.file : icons.upload} />
            </span>
            {file ? (
              <>
                <span className="max-w-full break-all font-semibold">{file.name}</span>
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                  {(file.size / 1_000_000).toFixed(2)} MB &middot; click to choose a different file
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold">Choose a PDF syllabus</span>
                <span className="text-sm text-zinc-500 dark:text-zinc-400">One PDF, up to 4 MB. Typed or scanned.</span>
              </>
            )}
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleChange}
              disabled={loading}
              className="sr-only"
              aria-label="Syllabus PDF"
            />
          </label>

          {error && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/60 dark:text-red-200">
              <Icon path={icons.alert} className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          {file && (
            <button onClick={handleExtract} disabled={loading} className={`${primaryButton} mt-4 w-full`}>
              {loading ? (
                <>
                  <Spinner /> Reading your syllabus...
                </>
              ) : (
                "Find my dates"
              )}
            </button>
          )}

          {loading && (
            <p role="status" className="mt-3 text-center text-sm text-zinc-500 dark:text-zinc-400">
              This can take up to a minute. Please keep this page open.
            </p>
          )}
        </section>

        {items && (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-xl font-semibold">Review your dates</h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Check each date against your syllabus. Only checked items with a date are added to your calendar.
              </p>
            </div>

            {items.length === 0 && (
              <p className={`${card} p-6 text-center text-sm text-zinc-500 dark:text-zinc-400`}>
                No items yet. Add one below.
              </p>
            )}

            <ul className="flex flex-col gap-3">
              {items.map((item) => {
                const style = TYPE_STYLES[item.type] ?? TYPE_STYLES.Assignment;
                return (
                  <li
                    key={item.id}
                    className={`${card} flex flex-col gap-3 border-l-4 p-4 ${style.stripe} ${
                      item.checked ? "" : "opacity-75"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        aria-label={`Include ${item.title}`}
                        checked={item.checked}
                        disabled={item.date === null}
                        onChange={() => setItems((cur) => toggleItem(cur, item.id))}
                        className="h-5 w-5 shrink-0 cursor-pointer accent-indigo-600 disabled:cursor-not-allowed"
                      />
                      <input
                        aria-label="Title"
                        value={item.title}
                        onChange={(e) => edit(item.id, { title: e.target.value })}
                        className={`${input} min-w-0 flex-1 font-medium`}
                      />
                      <button
                        onClick={() => setItems((cur) => deleteItem(cur, item.id))}
                        aria-label={`Delete ${item.title}`}
                        title="Delete"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/50"
                      >
                        <Icon path={icons.trash} className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Type
                        <select
                          value={item.type}
                          onChange={(e) => edit(item.id, { type: e.target.value })}
                          className={`${input} text-zinc-900 dark:text-zinc-100`}
                        >
                          {ITEM_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Date
                        <input
                          type="date"
                          value={item.date ?? ""}
                          onChange={(e) => edit(item.id, { date: e.target.value || null })}
                          className={`${input} text-zinc-900 dark:text-zinc-100`}
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Time (optional)
                        <input
                          type="time"
                          value={item.time ?? ""}
                          onChange={(e) => edit(item.id, { time: e.target.value || null })}
                          className={`${input} text-zinc-900 dark:text-zinc-100`}
                        />
                      </label>
                    </div>

                    {item.needsReview && (
                      <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        <Icon path={icons.warning} className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          <span className="font-semibold">Needs review.</span> The date is missing or uncertain.
                          {item.date === null && " Add a date to include it."}
                        </span>
                      </p>
                    )}

                    {item.sourceText && (
                      <p className="border-l-2 border-zinc-200 pl-3 text-sm italic text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                        &ldquo;{item.sourceText}&rdquo;
                      </p>
                    )}

                    <div>
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${style.badge}`}>
                        {item.type}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            <button onClick={() => setItems((cur) => addItem(cur, crypto.randomUUID()))} className={`${secondaryButton} self-start`}>
              <Icon path={icons.plus} className="h-4 w-4" /> Add item
            </button>

            <div className="sticky bottom-0 z-10 -mx-4 border-t border-zinc-200 bg-white/90 p-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border dark:border-zinc-800 dark:bg-zinc-900/90">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-center text-sm text-zinc-600 sm:text-left dark:text-zinc-400">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{exportCount}</span>{" "}
                  {exportCount === 1 ? "event" : "events"} ready to export
                </p>
                <button onClick={handleDownload} disabled={exportCount === 0} className={primaryButton}>
                  <Icon path={icons.download} className="h-4 w-4" /> Download calendar (.ics)
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="px-4 pb-8 text-center text-xs text-zinc-500 dark:text-zinc-500">
        Your PDF is sent to Google Gemini to find dates. This app doesn&apos;t store it.
      </footer>
    </div>
  );
}
