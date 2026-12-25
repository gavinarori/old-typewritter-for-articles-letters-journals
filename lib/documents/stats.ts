const WORD = /[\p{L}\p{N}]+(?:['’.\-][\p{L}\p{N}]+)*/gu;

export function countWords(text: string): number {
  let n = 0;
  WORD.lastIndex = 0;
  while (WORD.exec(text)) n++;
  return n;
}

export function countChars(text: string): number {
  // Characters a typist would count: spaces yes, line returns no.
  let n = 0;
  for (const ch of text) if (ch !== "\n") n++;
  return n;
}

export function readingMinutes(words: number): number {
  return words === 0 ? 0 : Math.max(1, Math.round(words / 225));
}

export function readingTime(words: number): string {
  const m = readingMinutes(words);
  return m === 0 ? "Nothing to read yet" : `${m} minute${m === 1 ? "" : "s"} to read`;
}

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

export const longDate = (t: number) => day.format(t);
export const weekdayDate = (t: number) => weekday.format(t).replace(",", "");
export const shortDate = (t: number) => short.format(t);

export function whenModified(t: number, now = Date.now()): string {
  const s = Math.round((now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  const a = new Date(t);
  const b = new Date(now);
  if (a.toDateString() === b.toDateString()) return `today at ${time.format(t)}`;
  b.setDate(b.getDate() - 1);
  if (a.toDateString() === b.toDateString()) return `yesterday at ${time.format(t)}`;
  return shortDate(t);
}
