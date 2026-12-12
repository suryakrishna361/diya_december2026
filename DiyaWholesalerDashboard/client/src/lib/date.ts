/**
 * The backend uses Java LocalDateTime which serializes without timezone info (no Z suffix).
 * Browsers treat bare ISO strings as LOCAL time, but the server stores UTC.
 * This helper appends Z so bare dates are correctly parsed as UTC.
 */
export function parseApiDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const ts = /Z$|[+-]\d{2}:?\d{2}$/.test(s) ? s : s + "Z";
  const d = new Date(ts);
  return isNaN(d.getTime()) ? null : d;
}

export function formatApiDate(
  s: string | null | undefined,
  opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }
): string {
  const d = parseApiDate(s);
  if (!d) return s ?? "";
  try {
    return d.toLocaleDateString("en-IN", opts);
  } catch {
    return s ?? "";
  }
}

export function formatApiDateTime(
  s: string | null | undefined,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }
): string {
  const d = parseApiDate(s);
  if (!d) return s ?? "";
  try {
    return d.toLocaleString("en-IN", opts);
  } catch {
    return s ?? "";
  }
}
