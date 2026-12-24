export const MAX_FILE_BYTES = 4_000_000;

// Returns an error message string, or null if the file is acceptable.
export function validatePdf(file) {
  if (!file) return "Please choose a PDF file.";
  const name = typeof file.name === "string" ? file.name.toLowerCase() : "";
  const isPdf = file.type === "application/pdf" || (!file.type && name.endsWith(".pdf"));
  if (!isPdf) return "That file isn't a PDF. Please upload a PDF syllabus.";
  if (!file.size) return "That file is empty.";
  if (file.size > MAX_FILE_BYTES) {
    return "That file is too large. The limit is 4 MB.";
  }
  return null;
}
