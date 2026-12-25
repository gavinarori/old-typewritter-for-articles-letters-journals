"use client";
import { useEffect, useRef } from "react";
import { indexAt } from "@/lib/engine/layout";
import { typeReady } from "@/lib/paper/ink";
import { baselineOf, LEFT_MARGIN, LINE_HEIGHT, PAGE } from "@/lib/paper/page";
import { PageCanvas, paperStock } from "@/lib/paper/PageCanvas";
import type { Machine } from "@/lib/scene/machine";
import { ENVIRONMENTS } from "@/lib/environments";
import { engine, useDesk } from "@/lib/store";
import { asset } from "@/lib/assets";

/**
 * For browsers without WebGL: the same sheet, ink, carriage and sound, drawn
 * flat. The page still slides under a fixed type point and rolls up as you go.
 */
export default function FlatDesk({ machine, onPlace }: { machine: Machine; onPlace: (i: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const carriage = useRef<HTMLDivElement>(null);
  const env = useDesk((s) => s.env);
  const lamp = useDesk((s) => s.lamp);
  const lit = useDesk((s) => s.mode !== "threshold") && lamp.on;

  useEffect(() => {
    let page: PageCanvas | null = null;
    let raf = 0, last = performance.now(), live = true;
    const draw = () => page && machine.sheet === engine.meta.id && page.draw(engine.layout, engine.text, engine.meta.title, machine.page, { face: useDesk.getState().typeface, ribbon: engine.meta.ribbon, spacing: engine.spacing }, engine.hasSelection ? [Math.min(engine.selStart, engine.selEnd), Math.max(engine.selStart, engine.selEnd)] : null, machine.sheet);
    void Promise.all([typeReady(), paperStock()]).then(([, stock]) => {
      if (!live) return;
      page = new PageCanvas(132, stock);
      page.canvas.style.width = "100%";
      host.current?.replaceChildren(page.canvas);
      machine.onPage = draw;
      machine.commitAt = machine.clock + 0.001;
    });
    const loop = (t: number) => {
      machine.step((t - last) / 1000);
      last = t;
      if (page && machine.commitAt && machine.clock >= machine.commitAt) { machine.commitAt = 0; machine.settleOn(engine); draw(); }
      const inch = (host.current?.clientWidth ?? 800) / PAGE.width;
      if (carriage.current) carriage.current.style.transform = `translateX(${machine.carriage * inch}px)`;
      if (host.current) host.current.style.transform = `translateY(${-(machine.feedOut + machine.liftOut + 0.15) * inch}px)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { live = false; cancelAnimationFrame(raf); machine.onPage = null; };
  }, [machine]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#120d09]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset(`views/${env}.webp`)} alt={`Outside: ${ENVIRONMENTS[env].name}`} className="absolute inset-x-0 top-0 h-[62%] w-full object-cover opacity-80 blur-[2px]" />
      <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-b from-[#3a2417] to-[#160d08]" />
      <div ref={carriage} className="absolute left-1/2 top-[62%] w-[min(760px,120vw)]" style={{ marginLeft: "calc(min(760px, 120vw) / -2)" }}>
        <div className="absolute inset-x-0 bottom-0 h-[62vh] overflow-hidden">
          <div ref={host} className="absolute left-0 top-full w-full cursor-text" onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect(), inch = r.width / PAGE.width;
            const row = Math.round(((e.clientY - r.top) / inch - baselineOf(0, engine.spacing) + 0.07) / LINE_HEIGHT[engine.spacing]);
            onPlace(indexAt(engine.layout, machine.page, Math.max(0, row), Math.round(((e.clientX - r.left) / inch - LEFT_MARGIN) / PAGE.pitch)));
          }} />
        </div>
        <div className="absolute -inset-x-10 top-0 h-16 rounded-[10px] bg-gradient-to-b from-[#3d3934] via-[#191715] to-[#0a0908] shadow-[0_18px_40px_rgba(0,0,0,.7)]" />
      </div>
      <div className="absolute left-1/2 top-[62%] h-7 w-6 -translate-x-1/2 -translate-y-1 border-x-[3px] border-[#c6bfae]" />
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity: lit ? lamp.brightness : 0, background: `radial-gradient(70% 60% at 62% 34%, rgba(255,${206 + (1 - lamp.warmth) * 34},${132 + (1 - lamp.warmth) * 96},.34), transparent)`, mixBlendMode: "screen" }} />
      <p className="absolute bottom-10 left-1/2 w-[min(560px,90vw)] -translate-x-1/2 text-center text-[16px] text-dim">This browser can’t draw the full room (it needs WebGL), so this is the plain desk. Everything you write works the same.</p>
    </div>
  );
}
