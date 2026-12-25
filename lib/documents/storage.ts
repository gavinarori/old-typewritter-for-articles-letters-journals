import { DOC_TYPES, type DocMeta } from "./types";
import { countChars, countWords } from "./stats";

/**
 * Local persistence. The index and each document's text live under separate
 * keys so that a keystroke only ever rewrites one document. All access goes
 * through guarded calls: private windows, full disks and blocked storage are
 * ordinary conditions here, not exceptions.
 */
const INDEX = "nightjar:index";
const TEXT = "nightjar:text:";
const DESK = "nightjar:desk";

export type WriteResult = "ok" | "full" | "blocked";

const memory = new Map<string, string>();
let usable: boolean | null = null;

export function storageAvailable(): boolean {
  if (usable !== null) return usable;
  try {
    const k = "nightjar:probe";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    usable = true;
  } catch {
    usable = false;
  }
  return usable;
}

function read(key: string): string | null {
  try {
    if (storageAvailable()) return window.localStorage.getItem(key);
  } catch { /* fall through to memory */ }
  return memory.get(key) ?? null;
}

function write(key: string, value: string): WriteResult {
  memory.set(key, value);
  if (!storageAvailable()) return "blocked";
  try {
    window.localStorage.setItem(key, value);
    return "ok";
  } catch {
    return "full";
  }
}

function remove(key: string) {
  memory.delete(key);
  try { window.localStorage.removeItem(key); } catch { /* nothing to remove */ }
}

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

function validMeta(d: unknown): d is DocMeta {
  const m = d as DocMeta;
  return !!m && typeof m.id === "string" && typeof m.title === "string" && DOC_TYPES.includes(m.type) && Number.isFinite(m.createdAt);
}

export function loadIndex(): { docs: DocMeta[]; currentId: string | null } {
  const raw = parse<{ docs: unknown[]; currentId: string | null }>(read(INDEX));
  const docs = (raw?.docs ?? []).filter(validMeta).map((d) => ({ ...d, tags: Array.isArray(d.tags) ? d.tags : [], ribbon: d.ribbon ?? "black", updatedAt: d.updatedAt ?? d.createdAt }));
  // An index lost to a crash can be rebuilt: the texts are still there.
  if (storageAvailable()) {
    try {
      const known = new Set(docs.map((d) => d.id));
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k?.startsWith(TEXT)) continue;
        const id = k.slice(TEXT.length);
        if (known.has(id)) continue;
        const text = localStorage.getItem(k) ?? "";
        if (!text.trim()) continue;
        docs.push({ id, title: "Recovered page", type: "note", createdAt: Date.now(), updatedAt: Date.now(), tags: [], words: countWords(text), chars: countChars(text), ribbon: "black" });
      }
    } catch { /* leave the index as it is */ }
  }
  return { docs, currentId: raw?.currentId ?? null };
}

export const saveIndex = (docs: DocMeta[], currentId: string | null) => write(INDEX, JSON.stringify({ v: 1, docs, currentId }));
export const loadText = (id: string) => read(TEXT + id) ?? "";
export const saveText = (id: string, text: string) => write(TEXT + id, text);
export const deleteText = (id: string) => remove(TEXT + id);
export const loadDesk = <T,>() => parse<T>(read(DESK));
export const saveDesk = (v: unknown) => write(DESK, JSON.stringify(v));
export const INDEX_KEY = INDEX;
export const textKey = (id: string) => TEXT + id;

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
