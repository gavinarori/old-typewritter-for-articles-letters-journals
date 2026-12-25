/** The key bank, in a US arrangement because that is what `event.code` names. */
export interface KeySpec {
  code: string;
  /** Lower legend, then upper legend when the key carries two. */
  legend: [string] | [string, string];
  row: 0 | 1 | 2 | 3 | 4;
  /** Column in key-widths, measured from the centre line. */
  x: number;
  /** Width in key-widths; anything above one is a bar rather than a disc. */
  w?: number;
  tone?: "dark" | "red" | "green";
  /** What touching the key types: [plain, shifted]. */
  types?: [string, string];
}

const letters = (row: 1 | 2 | 3, from: number, s: string): KeySpec[] =>
  [...s].map((ch, i) => ({ code: `Key${ch}`, legend: [ch], row, x: from + i, types: [ch.toLowerCase(), ch] }));

const pair = (code: string, a: string, b: string, row: 0 | 1 | 2 | 3, x: number): KeySpec => ({ code, legend: [a, b], row, x, types: [a, b] });

const number = "1!2@3#4$5%6^7&8*9(0)";

export const KEYS: KeySpec[] = [
  ...Array.from({ length: 10 }, (_, i) => pair(`Digit${number[i * 2]}`, number[i * 2], number[i * 2 + 1], 0, i - 5.75)),
  pair("Minus", "-", "_", 0, 4.25),
  pair("Equal", "=", "+", 0, 5.25),
  { code: "Backspace", legend: ["Back", "space"], row: 0, x: 6.35, tone: "red" },
  { code: "Tab", legend: ["Tab"], row: 1, x: -6.35, tone: "green" },
  ...letters(1, -5.25, "QWERTYUIOP"),
  pair("BracketLeft", "[", "{", 1, 4.75),
  pair("BracketRight", "]", "}", 1, 5.75),
  { code: "CapsLock", legend: ["Shift", "lock"], row: 2, x: -6.1, tone: "green" },
  ...letters(2, -5, "ASDFGHJKL"),
  pair("Semicolon", ";", ":", 2, 4),
  pair("Quote", "'", "\"", 2, 5),
  { code: "Enter", legend: ["Line", "return"], row: 2, x: 6.1, tone: "green" },
  { code: "ShiftLeft", legend: ["Shift"], row: 3, x: -5.75, tone: "green" },
  ...letters(3, -4.5, "ZXCVBNM"),
  pair("Comma", ",", "<", 3, 2.5),
  pair("Period", ".", ">", 3, 3.5),
  pair("Slash", "/", "?", 3, 4.5),
  { code: "ShiftRight", legend: ["Shift"], row: 3, x: 5.75, tone: "green" },
  { code: "Space", legend: [""], row: 4, x: 0, w: 7.6, types: [" ", " "] },
];

// Codes without a key of their own borrow the nearest sensible one.
const ALIAS: Record<string, string> = {
  Backslash: "BracketRight", Backquote: "Digit1", IntlBackslash: "ShiftLeft", Delete: "Backspace",
  NumpadEnter: "Enter", NumpadDecimal: "Period", NumpadAdd: "Equal", NumpadSubtract: "Minus", NumpadDivide: "Slash", NumpadMultiply: "Digit8",
};

const index = new Map(KEYS.map((k, i) => [k.code, i]));
const byChar = new Map<string, number>();
KEYS.forEach((k, i) => k.types?.forEach((c) => { if (!byChar.has(c)) byChar.set(c, i); }));

export function keyIndex(code: string): number {
  const n = /^Numpad(\d)$/.exec(code);
  return index.get(n ? `Digit${n[1]}` : ALIAS[code] ?? code) ?? -1;
}

/** Best key for a character that arrived without a key event (touch, IME, paste). */
export function keyForChar(ch: string): number {
  const base = ch.normalize("NFD")[0] ?? ch;
  return byChar.get(ch) ?? byChar.get(base) ?? byChar.get(base.toLowerCase()) ?? -1;
}

export const TYPEBARS = 44;
/** Which type bar swings for a key: left keys on the left, right on the right. */
const bars = KEYS.map((k, i) => ({ i, k })).filter(({ k }) => k.types && k.row < 4).sort((a, b) => a.k.x - b.k.x || a.k.row - b.k.row);
const barFor = new Map(bars.map(({ i }, n) => [i, Math.round((n / (bars.length - 1)) * (TYPEBARS - 1))]));
export const barIndex = (key: number) => barFor.get(key) ?? (Math.abs(key * 7) % TYPEBARS);
