"use client";
import { useEffect, useRef, useState } from "react";
import { asset, EMBEDDED } from "@/lib/assets";
import { audio } from "@/lib/audio/AudioDesk";
import { longDate, readingTime, whenModified } from "@/lib/documents/stats";
import { DOC_TYPES, RIBBON_LABEL, TYPE_LABEL, displayTitle, type DocMeta, type DocType, type Ribbon } from "@/lib/documents/types";
import { ENV_IDS, ENVIRONMENTS } from "@/lib/environments";
import { currentDoc, useDesk } from "@/lib/store";
import { Choices, Slide, Switch } from "./bits";

export function NewPanel() {
  const createDoc = useDesk((s) => s.createDoc);
  const [title, setTitle] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex flex-col gap-3">
      <h2>A fresh sheet</h2>
      <label className="block">
        <span className="mb-1 block">Title, if you have one</span>
        <input ref={ref} className="field" value={title} maxLength={140} placeholder="You can name it later" onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="grid gap-2">
        {DOC_TYPES.map((t) => (
          <button key={t} type="button" className="choice flex items-baseline justify-between gap-3" onClick={() => createDoc(t, title)}>
            <span>{TYPE_LABEL[t].one}</span>
            <span className="text-[15px] text-dim">{TYPE_LABEL[t].hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function WindowPanel() {
  const env = useDesk((s) => s.env);
  const prefs = useDesk((s) => s.prefs);
  return (
    <div className="flex flex-col gap-3">
      <h2>Outside the window</h2>
      <div role="radiogroup" aria-label="Weather and time of day" className="grid gap-2">
        {ENV_IDS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={env === id} className="choice flex items-center gap-3 !p-1.5" onClick={() => prefs({ env: id })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(`views/${id}.webp`)} alt="" width={84} height={52} className="h-[52px] w-[84px] flex-none rounded-[2px] object-cover" />
            <span className="min-w-0">
              <span className="block leading-tight">{ENVIRONMENTS[id].name}</span>
              <span className="block text-[15px] leading-tight text-dim">{ENVIRONMENTS[id].line}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function LampPanel() {
  const lamp = useDesk((s) => s.lamp);
  const setLamp = useDesk((s) => s.setLamp);
  return (
    <div className="flex flex-col gap-2">
      <h2>The lamp</h2>
      <Switch label={lamp.on ? "Lit" : "Off"} hint="Or pull the chain" checked={lamp.on} onChange={(on) => setLamp({ on })} />
      <Slide label="Brightness" value={lamp.brightness} ends={["Low", "Full"]} onChange={(brightness) => setLamp({ brightness, on: true })} />
      <Slide label="Warmth" value={lamp.warmth} ends={["Neutral white", "Warm yellow"]} track="linear-gradient(90deg, #f3efe6, #f6dba6 55%, #e79a3c)" onChange={(warmth) => setLamp({ warmth })} />
    </div>
  );
}

export function SoundPanel() {
  const sound = useDesk((s) => s.sound);
  const setSound = useDesk((s) => s.setSound);
  if (!audio.available) return <div className="flex flex-col gap-2"><h2>Sound</h2><p>This browser can’t play the room’s sounds. Everything else works as usual.</p></div>;
  return (
    <div className="flex flex-col gap-2">
      <h2>Sound</h2>
      <Switch label="All sound" checked={!sound.muted} onChange={(v) => setSound({ muted: !v })} />
      <hr />
      <Switch label="Typing sounds" checked={sound.typing} disabled={sound.muted} onChange={(typing) => setSound({ typing })} />
      <Slide label="Machine" value={sound.machine} disabled={sound.muted || !sound.typing} ends={["Felt pad", "Bare desk"]}
        onChange={(machine) => { setSound({ machine }); audio.strike(0, 0.8); }} />
      <Switch label="Margin bell" checked={sound.bell} disabled={sound.muted || !sound.typing} onChange={(bell) => { setSound({ bell }); if (bell) audio.bell(); }} />
      <hr />
      <Slide label="Weather and room" value={sound.ambience} disabled={sound.muted} ends={["Window shut", "Window open"]} onChange={(ambience) => setSound({ ambience })} />
    </div>
  );
}

const mod = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
const SHORTCUTS: [string, string][] = [
  [`${mod} S`, "Save now"], [`${mod} O`, "Library"], [`${mod} Enter`, "Read the finished page"], ...(EMBEDDED ? [] : [[`${mod} P`, "Print or save as PDF"] as [string, string]]), [`${mod} .`, "Hide or show controls"], ["Esc", "Leave the page for the controls"],
];

export function SettingsPanel() {
  const s = useDesk();
  return (
    <div className="flex flex-col gap-3">
      <h2>How it writes</h2>
      <Choices label="Typeface" value={s.typeface} onChange={(typeface) => s.prefs({ typeface })}
        options={[{ id: "pica", name: <span className="font-type text-[15px]">Pica</span> }, { id: "elite", name: <span className="text-[15px]" style={{ fontFamily: '"Nightjar Elite"' }}>Elite</span> }]} />
      <Choices label="Line spacing" columns={3} value={s.spacing} onChange={(spacing) => s.prefs({ spacing })}
        options={[{ id: "single", name: "Close" }, { id: "manuscript", name: "Normal" }, { id: "open", name: "Open" }]} />
      <Choices label="Carriage" value={s.travel} onChange={(travel) => s.prefs({ travel })}
        options={[{ id: "full", name: "Full travel" }, { id: "gentle", name: "Steadier page" }]} />
      <Slide label="Your chair" value={s.lean} ends={["Sat back", "Leaning in"]} onChange={(lean) => s.prefs({ lean })} />
      <hr />
      <Switch label="Fade controls while typing" checked={s.autohide} onChange={(autohide) => s.prefs({ autohide })} />
      <Switch label="Eraser marks" hint="Leaves a trace where you backspace" checked={s.eraserMarks} onChange={(eraserMarks) => s.prefs({ eraserMarks })} />
      <Switch label="Room movement" hint="Camera drift, curtains, dust, film grain" checked={s.movement} onChange={(movement) => s.prefs({ movement })} />
      <Switch label="Lightning" hint="Bright flashes when it rains" checked={s.lightning} onChange={(lightning) => s.prefs({ lightning })} />
      <hr />
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1.5 text-[16px]">
        {SHORTCUTS.map(([k, v]) => (<div key={k} className="contents"><dt><kbd>{k}</kbd></dt><dd className="text-dim">{v}</dd></div>))}
      </dl>
    </div>
  );
}

export function DocFields({ doc, tone = "plate" }: { doc: DocMeta; tone?: "plate" | "paper" }) {
  const update = useDesk((s) => s.updateDoc);
  const [title, setTitle] = useState(doc.title);
  const [tags, setTags] = useState(doc.tags.join(", "));
  useEffect(() => { setTitle(doc.title); setTags(doc.tags.join(", ")); /* only when another document is shown */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);
  const cls = tone === "plate" ? "field" : "paper-field";
  const commitTags = () => {
    const list = [...new Set(tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean))].slice(0, 12);
    if (list.join() !== doc.tags.join()) update(doc.id, { tags: list });
    setTags(list.join(", "));
  };
  return (
    <>
      <label className="block">
        <span className="mb-0.5 block">Title</span>
        <input className={cls} value={title} maxLength={140} placeholder={displayTitle({ ...doc, title: "" })}
          onChange={(e) => { setTitle(e.target.value); update(doc.id, { title: e.target.value }); }} />
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="mb-0.5 block">Kind</span>
          <select className={`${cls} appearance-none`} value={doc.type} onChange={(e) => update(doc.id, { type: e.target.value as DocType })}>
            {DOC_TYPES.map((t) => <option key={t} value={t} className="bg-[#efe6cf] text-ink">{TYPE_LABEL[t].one}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-0.5 block">Ribbon</span>
          <select className={`${cls} appearance-none`} value={doc.ribbon} onChange={(e) => update(doc.id, { ribbon: e.target.value as Ribbon })}>
            {(Object.keys(RIBBON_LABEL) as Ribbon[]).map((r) => <option key={r} value={r} className="bg-[#efe6cf] text-ink">{RIBBON_LABEL[r]}</option>)}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-0.5 block">Tags</span>
        <input className={cls} value={tags} placeholder="winter, family" onChange={(e) => setTags(e.target.value)} onBlur={commitTags} onKeyDown={(e) => e.key === "Enter" && commitTags()} />
      </label>
    </>
  );
}

export function DocFacts({ doc, live }: { doc: DocMeta; live?: { words: number; chars: number } }) {
  const words = live?.words ?? doc.words, chars = live?.chars ?? doc.chars;
  const rows: [string, string][] = [
    ["Begun", longDate(doc.createdAt)], ["Last touched", whenModified(doc.updatedAt)],
    ["Length", `${words.toLocaleString("en")} word${words === 1 ? "" : "s"}, ${chars.toLocaleString("en")} characters`], ["Reading time", readingTime(words)],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {rows.map(([k, v]) => <div key={k} className="contents"><dt className="opacity-75">{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

export function DetailsPanel({ live }: { live: { words: number; chars: number } }) {
  const doc = useDesk(currentDoc);
  if (!doc) return null;
  return (
    <div className="flex flex-col gap-3">
      <h2>About this page</h2>
      <DocFields doc={doc} />
      <hr />
      <DocFacts doc={doc} live={live} />
    </div>
  );
}

