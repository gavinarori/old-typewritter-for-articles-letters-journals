"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { linesOnPage } from "@/lib/engine/layout";
import { PageCanvas, paintPaper, paperStock } from "@/lib/paper/PageCanvas";
import { typeReady } from "@/lib/paper/ink";
import { air } from "@/lib/scene/atmosphere";
import { box, canvasTexture, inchUV, lathe, rod, tube, weld } from "@/lib/scene/build";
import { mat } from "@/lib/scene/materials";
import { tex } from "@/lib/scene/textures";
import { engine, useDesk } from "@/lib/store";
import { ContactShadow } from "./Room";

const hover = { onPointerOver: () => (document.body.style.cursor = "pointer"), onPointerOut: () => (document.body.style.cursor = "") };

function Cup() {
  const g = useMemo(() => ({
    cup: weld(lathe([[0, 0.12], [0.7, 0.12], [0.78, 0.2], [1.02, 0.55], [1.24, 1.2], [1.32, 1.9], [1.36, 2.12], [1.3, 2.14], [1.24, 1.9], [1.16, 1.2], [0.94, 0.6], [0.6, 0.34], [0, 0.3]], 56),
      tube([[1.24, 1.78, 0], [1.72, 1.86, 0], [2.02, 1.5, 0], [1.84, 1.02, 0], [1.2, 0.82, 0]], 0.105, 40, 12)),
    saucer: lathe([[0, 0.1], [0.9, 0.08], [1.1, 0.02], [1.3, 0.05], [2.1, 0.3], [2.35, 0.42], [2.36, 0.46], [2.1, 0.38], [1.2, 0.16], [0, 0.14]], 64),
    coffee: new THREE.CircleGeometry(1.22, 40).rotateX(-Math.PI / 2).translate(0, 1.66, 0),
    rim: new THREE.TorusGeometry(1.33, 0.03, 8, 64).rotateX(Math.PI / 2).translate(0, 2.13, 0),
  }), []);
  const m = useMemo(() => ({
    china: new THREE.MeshPhysicalMaterial({ color: "#cfc6b0", roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.8, side: THREE.DoubleSide }),
    coffee: new THREE.MeshPhysicalMaterial({ color: "#1a0d06", roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.5 }),
    line: new THREE.MeshStandardMaterial({ color: "#2f4a3c", roughness: 0.4 }),
    steam: new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, n: { value: tex.townC() }, k: { value: new THREE.Color() } },
      vertexShader: `varying vec2 v; void main(){ v=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.x+=position.x; vec4 up=viewMatrix*vec4(0.,1.,0.,0.); c.xyz+=up.xyz*position.y; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 v; uniform float t; uniform sampler2D n; uniform vec3 k;
        void main(){ float w=texture2D(n, vec2(v.x*.05+.3, v.y*.09-t*.012)).b-.5; float x=v.x-.5+w*.9*v.y+sin(v.y*5.-t*.6)*.05*v.y;
        float s=texture2D(n, vec2(x*.16+.1, v.y*.07-t*.021), 1.5).b*.65+texture2D(n, vec2(x*.3+.6, v.y*.13-t*.034), 1.5).b*.35; float a=smoothstep(.34,.0,abs(x)/(.4+v.y*.75))*smoothstep(.38,.64,s)*smoothstep(0.,.14,v.y)*smoothstep(1.,.2,v.y);
        gl_FragColor=vec4(k, a*.42); 
        #include <colorspace_fragment>
        }`,
    }),
  }), []);
  useFrame(() => {
    m.steam.uniforms.t.value = air.time;
    const l = air.lampColor, p = air.p;
    (m.steam.uniforms.k.value as THREE.Color).setRGB(p.fillSky[0] * p.fill * 0.7 + l.r * air.lamp * 0.55 + p.glowColor[0] * p.glow * 0.12, p.fillSky[1] * p.fill * 0.7 + l.g * air.lamp * 0.5 + p.glowColor[1] * p.glow * 0.12, p.fillSky[2] * p.fill * 0.7 + l.b * air.lamp * 0.45 + p.glowColor[2] * p.glow * 0.12);
  });
  return (
    <group position={[-9.6, 0, -3.6]} rotation={[0, -0.6, 0]}>
      <mesh geometry={g.saucer} material={m.china} castShadow receiveShadow />
      <mesh geometry={g.cup} material={m.china} castShadow receiveShadow />
      <mesh geometry={g.rim} material={m.line} />
      <mesh geometry={g.coffee} material={m.coffee} />
      <mesh material={m.steam} position={[0, 1.8, 0]} raycast={() => null}><planeGeometry args={[2.6, 6.4, 1, 1]} onUpdate={(p) => p.translate(0, 3.2, 0)} /></mesh>
    </group>
  );
}

function Clock() {
  const hour = useRef<THREE.Mesh>(null!), minute = useRef<THREE.Mesh>(null!), second = useRef<THREE.Mesh>(null!);
  const g = useMemo(() => {
    const spin = (pts: [number, number][]) => lathe(pts, 56).rotateX(Math.PI / 2).translate(0, 2.05, 0);
    const leg = (x: number) => tube([[x * 0.62, 0.62, 0.1], [x * 0.95, 0.3, 0.2], [x * 1.12, 0.02, 0.3]], 0.12, 12, 10);
    return {
      body: inchUV(weld(spin([[0, -0.62], [1.2, -0.6], [1.62, -0.4], [1.72, 0], [1.72, 0.42], [1.8, 0.5], [1.76, 0.62], [1.6, 0.64], [1.54, 0.52]]), leg(-1), leg(1),
        lathe([[0, 0.5], [0.3, 0.44], [0.52, 0.2], [0.56, 0]], 28, true, [-0.8, 3.72, 0.05], [0, 0, 0.42]), lathe([[0, 0.5], [0.3, 0.44], [0.52, 0.2], [0.56, 0]], 28, true, [0.8, 3.72, 0.05], [0, 0, -0.42]), rod(0.06, 0.5, "y", [0, 3.95, 0.05]), new THREE.SphereGeometry(0.14, 14, 10).translate(0, 4.22, 0.05)), 0.3),
      hour: box(0.13, 0.88, 0.02, 0.01, [0, 0.36, 0]), minute: box(0.085, 1.28, 0.02, 0.01, [0, 0.54, 0]), second: box(0.022, 0.5, 0.01, 0.004, [0, 0.2, 0]),
    };
  }, []);
  const m = useMemo(() => ({
    dial: new THREE.MeshPhysicalMaterial({
      roughness: 0.7, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.7,
      map: canvasTexture(512, 512, (c, w) => {
        const h = w / 2;
        const gr = c.createRadialGradient(h, h, 20, h, h, h);
        gr.addColorStop(0, "#e2d6b8"); gr.addColorStop(1, "#c3b088");
        c.fillStyle = gr; c.fillRect(0, 0, w, w);
        c.fillStyle = "#2a201a"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '58px "Nightjar Goudy", Georgia, serif';
        for (let i = 0; i < 60; i++) { c.save(); c.translate(h, h); c.rotate((i * Math.PI) / 30); c.fillRect(-1.5, -h + 14, 3, i % 5 ? 8 : 16); c.restore(); }
        for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; c.fillText(String(i), h + Math.sin(a) * 186, h - Math.cos(a) * 186 + 4); }
        c.lineWidth = 2; c.strokeStyle = "#2a201a"; c.beginPath(); c.arc(h, h + 84, 40, 0, 7); c.stroke();
      }),
    }),
    hand: new THREE.MeshStandardMaterial({ color: "#1d1814", roughness: 0.4, metalness: 0.4 }),
  }), []);
  useFrame(() => {
    const d = new Date();
    const s = d.getSeconds() + Math.min(1, (d.getMilliseconds() / 1000) * 9) - 1;
    const mn = d.getMinutes() + d.getSeconds() / 60;
    hour.current.rotation.z = -((d.getHours() % 12) + mn / 60) * (Math.PI / 6);
    minute.current.rotation.z = -mn * (Math.PI / 30);
    second.current.rotation.z = -s * (Math.PI / 30);
  });
  return (
    <group position={[8.0, 0, -11.2]} rotation={[0, -0.22, 0]} scale={1.05}>
      <mesh geometry={g.body} material={mat.brass()} castShadow receiveShadow />
      <mesh material={m.dial} position={[0, 2.05, 0.5]}><circleGeometry args={[1.6, 56]} /></mesh>
      <mesh ref={hour} geometry={g.hour} material={m.hand} position={[0, 2.05, 0.54]} />
      <mesh ref={minute} geometry={g.minute} material={m.hand} position={[0, 2.05, 0.57]} />
      <mesh ref={second} geometry={g.second} material={m.hand} position={[0, 1.52, 0.53]} />
      <mesh position={[0, 2.05, 0.6]} rotation={[Math.PI / 2, 0, 0]} material={m.hand}><cylinderGeometry args={[0.09, 0.09, 0.05, 16]} /></mesh>
    </group>
  );
}

function InkAndPen() {
  const g = useMemo(() => ({
    glass: weld(box(1.7, 1.35, 1.7, 0.22, [0, 0.68, 0]), lathe([[0.62, 1.3], [0.62, 1.5]], 32, false)),
    cap: lathe([[0, 2.05], [0.6, 2.03], [0.7, 1.95], [0.72, 1.5], [0.66, 1.46]], 40, false),
    label: box(1.2, 0.78, 0.02, 0.01, [0, 0.72, 0.86]),
    pen: weld(lathe([[0, -2.6], [0.1, -2.55], [0.16, -2.2], [0.2, -0.6], [0.21, 0.2], [0.19, 0.24]], 24, false), lathe([[0.17, 0.26], [0.17, 0.9], [0.1, 1.2]], 24, false)),
    band: weld(rod(0.215, 0.08, "y", [0, 0.22, 0], 24), rod(0.215, 0.05, "y", [0, -0.62, 0], 24), box(0.07, 1.6, 0.05, 0.02, [0, -1.4, 0.22])),
    nib: lathe([[0.1, 1.18], [0.07, 1.5], [0.012, 1.86]], 12, false).scale(1, 1, 0.45),
  }), []);
  const m = useMemo(() => ({
    glass: new THREE.MeshPhysicalMaterial({ color: "#0b1420", roughness: 0.06, clearcoat: 1, envMapIntensity: 1.5 }),
    label: new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(256, 168, (c, w, h) => { c.fillStyle = "#d2c29a"; c.fillRect(0, 0, w, h); c.strokeStyle = "#23324c"; c.lineWidth = 5; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = "#23324c"; c.textAlign = "center"; c.font = 'italic 50px "Nightjar Goudy", Georgia, serif'; c.fillText("Blue-black", w / 2, 82); c.font = '28px "Nightjar Goudy", Georgia, serif'; c.fillText("writing ink", w / 2, 122); }) }),
  }), []);
  return (
    <>
      <group position={[-7.6, 0, -8.6]} rotation={[0, 0.3, 0]}>
        <mesh geometry={g.glass} material={m.glass} castShadow receiveShadow />
        <mesh geometry={g.cap} material={mat.bakelite()} castShadow />
        <mesh material={m.label} position={[0, 0.72, 0.862]}><planeGeometry args={[1.2, 0.79]} /></mesh>
      </group>
      <group position={[8.7, 0.22, 7.0]} rotation={[Math.PI / 2, 0, 0.72]}>
        <mesh geometry={g.pen} material={mat.bakelite()} castShadow />
        <mesh geometry={g.band} material={mat.brass()} />
        <mesh geometry={g.nib} material={mat.brass()} />
      </group>
    </>
  );
}

function Notebook({ onOpen }: { onOpen: () => void }) {
  const g = useMemo(() => ({
    cover: weld(box(6.4, 0.12, 8.6, 0.05, [0, 0.95, 0]), box(6.4, 0.12, 8.6, 0.05, [0, 0.06, 0]), rod(0.5, 8.6, "z", [-3.05, 0.5, 0], 24)),
    leaves: box(5.95, 0.78, 8.2, 0.03, [0.1, 0.5, 0]),
    marker: box(0.26, 0.02, 1.6, 0.005, [0.8, 0.4, 4.7], [0.35, 0.1, 0]),
  }), []);
  const m = useMemo(() => ({
    cloth: new THREE.MeshStandardMaterial({ color: "#5b1c18", roughness: 0.78, bumpMap: tex.linen(), bumpScale: 0.5, envMapIntensity: 0.5 }),
    leaves: new THREE.MeshStandardMaterial({ color: "#c9b88f", roughness: 0.95 }),
    tag: new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(384, 200, (c, w, h) => { c.fillStyle = "#d9cba6"; c.fillRect(0, 0, w, h); c.strokeStyle = "#3a2a1c"; c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = "#2d211a"; c.textAlign = "center"; c.font = '46px "Nightjar Pica", monospace'; c.fillText("Writings", w / 2, h / 2 + 14); }) }),
    ribbon: new THREE.MeshStandardMaterial({ color: "#1e3b2d", roughness: 0.8 }),
  }), []);
  return (
    <group position={[12.3, 0, 5.2]} rotation={[0, -0.24, 0]} onPointerDown={(e) => { e.stopPropagation(); onOpen(); }} {...hover}>
      <mesh geometry={g.cover} material={m.cloth} castShadow receiveShadow />
      <mesh geometry={g.leaves} material={m.leaves} receiveShadow />
      <mesh geometry={g.marker} material={m.ribbon} />
      <mesh material={m.tag} position={[0.3, 1.018, -1.9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[3, 1.56]} /></mesh>
    </group>
  );
}

/** The finished pages, squared up roughly at the writer's left hand. */
function FinishedPages({ onRead }: { onRead: () => void }) {
  const face = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, envMapIntensity: 0.4 }), []);
  const blank = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9bb95", roughness: 0.95, envMapIntensity: 0.4 }), []);
  useEffect(() => {
    let page: PageCanvas | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let live = true;
    let shown = "";
    const paint = () => {
      if (!page || !live) return;
      const l = engine.layout;
      // the last page that has left the machine, or a blank sheet
      const n = engine.pos.page - 1;
      const key = `${engine.meta.id}|${n}`;
      if (key === shown) return;
      shown = key;
      if (n >= 0 && linesOnPage(l, n)[1] > 0) page.draw(l, engine.text, engine.meta.title, n, { face: useDesk.getState().typeface, ribbon: engine.meta.ribbon, spacing: engine.spacing }, null, engine.meta.id);
      else paintPaper(page.canvas.getContext("2d")!, page.canvas.width, page.canvas.height, null, 4);
      (face.map as THREE.Texture).needsUpdate = true;
    };
    void Promise.all([typeReady(), paperStock()]).then(([, stock]) => {
      if (!live) return;
      page = new PageCanvas(72, stock, false);
      const t = new THREE.CanvasTexture(page.canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      face.map = t;
      face.needsUpdate = true;
      paint();
    });
    const off = engine.on(() => { if (timer) clearTimeout(timer); timer = setTimeout(paint, 900); });
    return () => { live = false; off(); if (timer) clearTimeout(timer); };
  }, [face]);
  const sheets = useMemo(() => [[0, 0, 0.02], [0.18, 0.14, -0.05], [-0.12, 0.05, 0.075]], []);
  return (
    <group position={[-13.0, 0, 4.4]} rotation={[0, 0.22, 0]} onPointerDown={(e) => { e.stopPropagation(); onRead(); }} {...hover}>
      <mesh position={[0, 0.12, 0]} material={blank} castShadow receiveShadow><boxGeometry args={[8.5, 0.2, 11]} /></mesh>
      {sheets.map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.235 + i * 0.02, z]} rotation={[-Math.PI / 2, 0, r]} material={i === 2 ? face : blank} receiveShadow><planeGeometry args={[8.5, 11]} /></mesh>
      ))}
    </group>
  );
}

/** Motes, lit only where there is light to catch. */
function Dust() {
  const { geometry, material } = useMemo(() => {
    const n = 170;
    const p = new Float32Array(n * 3), s = new Float32Array(n);
    const r = (i: number, k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < n; i++) { p.set([-13 + r(i, 1) * 26, 1 + r(i, 2) * 15, -14 + r(i, 3) * 22], i * 3); s[i] = r(i, 4); }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geometry.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, lamp: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, px: { value: 900 }, at: { value: new THREE.Vector3(8.3, 11.6, 2.2) } },
      vertexShader: `attribute float seed; uniform float t, px; uniform vec3 at, lamp, sun; varying vec3 c;
        void main(){ vec3 p=position; p.x+=sin(t*.11+seed*40.)*1.6+sin(t*.05+seed*9.)*1.2; p.y+=sin(t*.07+seed*70.)*1.3-mod(t*.02*(.5+seed),2.); p.z+=cos(t*.09+seed*23.)*1.4;
        vec3 d=p-at; float r=length(d); float cone=smoothstep(.35,.85,dot(d/r, normalize(vec3(-.62,-.76,-.1))));
        c=lamp*cone*26./(r*r+9.)+sun*(.35+.65*smoothstep(-.4,.6,sin(p.x*.5-p.z*.32)));
        c*=.5+.5*sin(t*(.4+seed)+seed*60.);
        vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(px*(.022+.04*seed)/-m.z,1.,9.); }`,
      fragmentShader: `varying vec3 c; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(c*smoothstep(.5,.0,r),1.); }`,
    });
    return { geometry, material };
  }, []);
  useFrame(({ size, viewport, camera }) => {
    const u = material.uniforms;
    u.t.value = useDesk.getState().movement ? air.time : 0;
    u.px.value = (size.height * viewport.dpr) / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
    (u.lamp.value as THREE.Color).copy(air.lampColor).multiplyScalar(air.lamp * 0.85);
    (u.sun.value as THREE.Color).setRGB(...air.p.beamColor).multiplyScalar(air.p.beam * air.p.dust * 0.055);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />;
}

export function DeskObjects({ onLibrary, onRead }: { onLibrary: () => void; onRead: () => void }) {
  return (
    <group>
      <Cup /><Clock /><InkAndPen />
      <Notebook onOpen={onLibrary} />
      <FinishedPages onRead={onRead} />
      <Dust />
      <ContactShadow at={[-9.6, -3.6]} size={[3.6, 3.6]} strength={0.7} />
      <ContactShadow at={[-7.6, -8.6]} size={[2.1, 2.1]} strength={0.8} />
      <ContactShadow at={[8.0, -11.2]} size={[3.4, 2]} strength={0.7} />
      <ContactShadow at={[12.3, 5.2]} size={[7, 9.2]} strength={0.75} rot={-0.24} />
      <ContactShadow at={[-13, 4.4]} size={[8.9, 11.4]} strength={0.6} rot={0.22} />
    </group>
  );
}
