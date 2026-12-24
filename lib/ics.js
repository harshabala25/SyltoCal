const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;
const encoder = new TextEncoder();

const pad = (n, width = 2) => String(n).padStart(width, "0");

function formatDate(d) {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

function formatDateTime(d) {
  return `${formatDate(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

// Dates are built and read with UTC methods only, so the machine's timezone never shifts them.
function parseDate(date, time) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time ? time.split(":").map(Number) : [0, 0];
  return new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
}

export function escapeText(text) {
  return String(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

// Folds a line so no line is longer than 75 octets, without splitting a multi-byte character.
export function foldLine(line) {
  if (encoder.encode(line).length <= MAX_LINE_OCTETS) return line;
  const parts = [];
  let current = "";
  let currentOctets = 0;
  let limit = MAX_LINE_OCTETS;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (currentOctets + size > limit) {
      parts.push(current);
      current = "";
      currentOctets = 0;
      limit = MAX_LINE_OCTETS - 1; // continuation lines start with one space
    }
    current += ch;
    currentOctets += size;
  }
  parts.push(current);
  return parts.join(CRLF + " ");
}

function eventLines(item, stamp) {
  const lines = ["BEGIN:VEVENT", `UID:${item.id}@syltocal`, `DTSTAMP:${stamp}`];
  if (item.time) {
    const start = parseDate(item.date, item.time);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    lines.push(`DTSTART:${formatDateTime(start)}`, `DTEND:${formatDateTime(end)}`);
  } else {
    const start = parseDate(item.date, null);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    lines.push(`DTSTART;VALUE=DATE:${formatDate(start)}`, `DTEND;VALUE=DATE:${formatDate(end)}`);
  }
  lines.push(`SUMMARY:${escapeText(item.title)}`);
  const description = [item.type, item.sourceText].filter(Boolean).join(": ");
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);
  lines.push("END:VEVENT");
  return lines;
}

// Builds an .ics file from items. Items without a date are skipped.
export function buildIcs(items, now = new Date()) {
  const stamp = `${formatDateTime(now)}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SyltoCal//Syllabus to Calendar//EN",
    "CALSCALE:GREGORIAN",
    ...items.filter((item) => item.date).flatMap((item) => eventLines(item, stamp)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
