// Turns the response from /api/extract into { items } or { error }. Never throws.
// Handles replies that aren't our JSON, such as a gateway timeout page from the host.
export async function readExtractResponse(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    // Not JSON; fall through to a message based on the status code.
  }

  if (res.ok) {
    if (data && Array.isArray(data.items)) return { items: data.items };
    return { error: "Got an unexpected reply from the server. Please try again." };
  }

  if (data && typeof data.error === "string" && data.error) return { error: data.error };

  if (res.status === 413) return { error: "That file is too large. The limit is 4 MB." };
  if (res.status === 429) return { error: "Too many requests right now. Please wait a minute and try again." };
  if (res.status === 504 || res.status === 408) return { error: "Reading the syllabus took too long. Please try again." };
  return { error: "Something went wrong reading the syllabus. Please try again." };
}

export const NETWORK_ERROR = "Could not reach the server. Check your connection and try again.";
