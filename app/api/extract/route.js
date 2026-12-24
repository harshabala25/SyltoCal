import { validatePdf } from "@/lib/validatePdf";

// Step D: fake data. Replaced by real Gemini extraction in Step G.
const SAMPLE_ITEMS = [
  { title: "Final Exam", type: "Exam", date: "2026-12-15", time: "09:00", sourceText: "Final Exam: Dec 15, 9:00 AM", needsReview: false },
  { title: "Midterm Exam", type: "Exam", date: "2026-10-20", time: "14:00", sourceText: "Midterm: October 20, 2:00 PM", needsReview: false },
  { title: "Homework 1", type: "Assignment", date: "2026-09-12", time: null, sourceText: "HW1 due Sept 12", needsReview: false },
  { title: "Group Project", type: "Project", date: null, time: null, sourceText: "Group project due Week 12", needsReview: true },
  { title: "Quiz 1", type: "Quiz", date: "2026-09-26", time: null, sourceText: "Quiz 1 - Sept 26", needsReview: false },
  { title: "Final Presentation", type: "Presentation", date: "2026-12-08", time: null, sourceText: "Presentations: Dec 8", needsReview: false },
];

function byDate(a, b) {
  if (a.date === null && b.date === null) return 0;
  if (a.date === null) return 1;
  if (b.date === null) return -1;
  return (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""));
}

function errorResponse(message, status) {
  return Response.json({ error: message }, { status });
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

  const items = SAMPLE_ITEMS.map((item) => ({ id: crypto.randomUUID(), ...item })).sort(byDate);
  return Response.json({ items });
}
