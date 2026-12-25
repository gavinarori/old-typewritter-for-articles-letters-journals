"use client";
import { create } from "zustand";
import { ENV_IDS, type EnvId } from "./environments";
import type { Spacing } from "./paper/page";
import { TypingEngine } from "./engine/TypingEngine";
import { deleteText, loadDesk, loadIndex, loadText, newId, saveDesk, saveIndex, saveText, storageAvailable, INDEX_KEY, textKey } from "./documents/storage";
import { countChars, countWords } from "./documents/stats";
import type { DocMeta, DocType, Ribbon } from "./documents/types";

export type Mode = "threshold" | "write" | "read" | "library";
export type Panel = null | "new" | "window" | "lamp" | "sound" | "settings" | "details" | "publish";
export type SaveState = "saved" | "unsaved" | "saving" | "full" | "blocked";
export type Typeface = "pica" | "elite";

export interface Preferences {
  env: EnvId;
  lamp: { on: boolean; brightness: number; warmth: number };
  sound: { muted: boolean; typing: boolean; machine: number; ambience: number; bell: boolean };
  typeface: Typeface;
  spacing: Spacing;
  travel: "full" | "gentle";
  /** 0 is sat back in the chair, 1 is nose to the paper. */
  lean: number;
  autohide: boolean;
  lightning: boolean;
  eraserMarks: boolean;
  movement: boolean;
  sites: { wordpress: string; substack: string };
}

export const DEFAULTS: Preferences = {
  env: "rain",
  lamp: { on: false, brightness: 0.72, warmth: 0.78 },
  sound: { muted: false, typing: true, machine: 0.7, ambience: 0.55, bell: true },
  typeface: "pica",
  spacing: "manuscript",
  travel: "full",
  lean: 0.45,
  autohide: true,
  lightning: true,
  eraserMarks: true,
  movement: true,
  sites: { wordpress: "", substack: "" },
};

/** The single writing machine. Lives outside React on purpose. */
export const engine = new TypingEngine();

interface Desk extends Preferences {
  ready: boolean;
  mode: Mode;
  panel: Panel;
  controlsHidden: boolean;
  docs: DocMeta[];
  currentId: string | null;
  save: SaveState;
  toast: { id: number; text: string } | null;

  boot: () => void;
  setMode: (m: Mode) => void;
  setPanel: (p: Panel) => void;
  setControlsHidden: (v: boolean) => void;
  prefs: (p: Partial<Preferences>) => void;
  setLamp: (p: Partial<Preferences["lamp"]>) => void;
  setSound: (p: Partial<Preferences["sound"]>) => void;
  say: (text: string) => void;

  createDoc: (type: DocType, title?: string) => string;
  openDoc: (id: string, mode?: Mode) => void;
  updateDoc: (id: string, patch: Partial<Pick<DocMeta, "title" | "type" | "tags" | "ribbon">>) => void;
  duplicateDoc: (id: string) => string;
  deleteDoc: (id: string) => void;
}

const DESK_KEYS = Object.keys(DEFAULTS) as (keyof Preferences)[];
let timer: ReturnType<typeof setTimeout> | null = null;
let settle: ReturnType<typeof setTimeout> | null = null;
let deskTimer: ReturnType<typeof setTimeout> | null = null;
let savedRevision = 0;

const pick = (d: Desk): Preferences => Object.fromEntries(DESK_KEYS.map((k) => [k, d[k]])) as unknown as Preferences;

function sanitise(p: Partial<Preferences> | null): Partial<Preferences> {
  if (!p || typeof p !== "object") return {};
  const out = Object.fromEntries(DESK_KEYS.filter((k) => p[k] !== undefined && typeof p[k] === typeof DEFAULTS[k]).map((k) => [k, p[k]])) as Partial<Preferences>;
  if (out.env && !ENV_IDS.includes(out.env)) delete out.env;
  out.lamp = { ...DEFAULTS.lamp, ...out.lamp };
  out.sound = { ...DEFAULTS.sound, ...out.sound };
  out.sites = { ...DEFAULTS.sites, ...out.sites };
  return out;
}

export const useDesk = create<Desk>()((set, get) => {
  const persistDesk = () => {
    if (deskTimer) clearTimeout(deskTimer);
    deskTimer = setTimeout(() => saveDesk(pick(get())), 200);
  };
  const persistIndex = () => {
    const r = saveIndex(get().docs, get().currentId);
    if (r !== "ok") set({ save: r });
    return r;
  };
  const loadEngine = (d: DocMeta) => {
    engine.load(d, loadText(d.id));
    savedRevision = engine.revision;
  };
  const freshMeta = (type: DocType, title = ""): DocMeta => ({
    id: newId(), title, type, createdAt: Date.now(), updatedAt: Date.now(), tags: [], words: 0, chars: 0, ribbon: "black",
  });

  return {
    ...DEFAULTS,
    ready: false,
    mode: "threshold",
    panel: null,
    controlsHidden: false,
    docs: [],
    currentId: null,
    save: "saved",
    toast: null,

    boot: () => {
      if (get().ready) return;
      const prefs = sanitise(loadDesk<Partial<Preferences>>());
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) Object.assign(prefs, { movement: false, lightning: false, travel: "gentle" });
      engine.spacing = prefs.spacing ?? DEFAULTS.spacing;
      let { docs, currentId } = loadIndex();
      let current = docs.find((d) => d.id === currentId) ?? [...docs].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (!current) {
        current = freshMeta("letter");
        docs = [current];
      }
      currentId = current.id;
      set({ ...prefs, docs, currentId, ready: true, save: storageAvailable() ? "saved" : "blocked" });
      loadEngine(current);
      persistIndex();

      engine.on((e) => {
        if (e.type === "caret" || e.type === "load" || e.type === "relayout" || e.type === "bell") return;
        scheduleSave();
      });
      const flush = () => saveNow();
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
      // Another tab changed something: take its word for anything not being edited here.
      window.addEventListener("storage", (e) => {
        const s = get();
        if (e.key === INDEX_KEY) {
          const next = loadIndex().docs;
          const mine = s.docs.find((d) => d.id === s.currentId);
          if (mine && !next.some((d) => d.id === mine.id)) next.push(mine);
          set({ docs: next });
        }
        if (s.currentId && e.key === textKey(s.currentId) && engine.revision === savedRevision && e.newValue !== null) {
          const d = s.docs.find((x) => x.id === s.currentId);
          if (d) loadEngine(d);
        }
      });
    },

    setMode: (mode) => {
      if (mode !== "write") saveNow();
      set({ mode, panel: null });
    },
    setPanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),
    setControlsHidden: (controlsHidden) => set({ controlsHidden, panel: controlsHidden ? null : get().panel }),
    prefs: (p) => { set(p); if (p.spacing) engine.setSpacing(p.spacing); persistDesk(); },
    setLamp: (p) => { set((s) => ({ lamp: { ...s.lamp, ...p } })); persistDesk(); },
    setSound: (p) => { set((s) => ({ sound: { ...s.sound, ...p } })); persistDesk(); },
    say: (text) => set({ toast: { id: Date.now(), text } }),

    createDoc: (type, title = "") => {
      saveNow();
      const d = freshMeta(type, title.trim());
      // a blank sheet already in the machine is simply replaced
      const s = get();
      const cur = s.docs.find((x) => x.id === s.currentId);
      const drop = cur && !engine.text.trim() && !cur.title.trim() && !cur.tags.length ? cur.id : null;
      if (drop) deleteText(drop);
      set({ docs: [d, ...s.docs.filter((x) => x.id !== drop)], currentId: d.id, mode: "write", panel: null });
      loadEngine(d);
      persistIndex();
      return d.id;
    },
    openDoc: (id, mode = "write") => {
      const d = get().docs.find((x) => x.id === id);
      if (!d) return;
      if (id !== get().currentId) {
        saveNow();
        set({ currentId: id });
        loadEngine(d);
        persistIndex();
      }
      set({ mode, panel: null });
    },
    updateDoc: (id, patch) => {
      set((s) => ({ docs: s.docs.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d)) }));
      if (id === get().currentId) engine.setMeta(get().docs.find((d) => d.id === id)!);
      persistIndex();
    },
    duplicateDoc: (id) => {
      saveNow();
      const src = get().docs.find((d) => d.id === id)!;
      const copy: DocMeta = { ...src, id: newId(), title: src.title ? `${src.title} (copy)` : "", createdAt: Date.now(), updatedAt: Date.now(), tags: [...src.tags] };
      const r = saveText(copy.id, loadText(id));
      set((s) => ({ docs: [copy, ...s.docs], save: r === "ok" ? s.save : r }));
      persistIndex();
      return copy.id;
    },
    deleteDoc: (id) => {
      deleteText(id);
      const rest = get().docs.filter((d) => d.id !== id);
      if (id === get().currentId) {
        const next = [...rest].sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? freshMeta("letter");
        if (!rest.length) rest.push(next);
        set({ docs: rest, currentId: next.id });
        loadEngine(next);
      } else set({ docs: rest });
      persistIndex();
    },
  };
});

function scheduleSave() {
  if (useDesk.getState().save !== "unsaved") useDesk.setState({ save: "unsaved" });
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    useDesk.setState({ save: "saving" });
    if (settle) clearTimeout(settle);
    settle = setTimeout(saveNow, 240);
  }, 700);
}

/** Write the open document now. Safe to call at any time. */
export function saveNow() {
  if (timer) clearTimeout(timer);
  if (settle) clearTimeout(settle);
  timer = settle = null;
  const s = useDesk.getState();
  if (!s.ready || !s.currentId || engine.revision === savedRevision || engine.meta.id !== s.currentId) return;
  const r = saveText(s.currentId, engine.text);
  const docs = s.docs.map((d) => (d.id === s.currentId ? { ...d, updatedAt: Date.now(), words: countWords(engine.text), chars: countChars(engine.text) } : d));
  useDesk.setState({ docs });
  const r2 = saveIndex(docs, s.currentId);
  savedRevision = engine.revision;
  useDesk.setState({ save: r === "ok" ? (r2 === "ok" ? "saved" : r2) : r });
}

export const currentDoc = (s: Desk) => s.docs.find((d) => d.id === s.currentId) ?? null;
