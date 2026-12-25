"""Generates every bitmap used in the room. Run: python3 tools/make_textures.py
Nothing here is sampled from photographs; it is all shaped noise and drawing."""
import os, sys, math
import numpy as np, cv2
import cairocffi as cairo
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'textures')
rng = np.random.default_rng(1947)

def noise(h, w, beta=2.0, ax=1.0, ay=1.0, lo=0.0, hi=1e9, seed=None):
    """Tileable fractal noise from shaped FFT spectrum. ax/ay stretch features."""
    r = np.random.default_rng(seed) if seed is not None else rng
    fy = np.fft.fftfreq(h)[:, None] * h * ay
    fx = np.fft.rfftfreq(w)[None, :] * w * ax
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    amp = f ** (-beta / 2.0)
    amp[(f < lo) | (f > hi)] = 0; amp[0, 0] = 0
    ph = r.uniform(0, 2 * np.pi, f.shape)
    n = np.fft.irfft2(amp * np.exp(1j * ph), s=(h, w)).astype(np.float32)
    n -= n.mean(); n /= n.std() + 1e-9
    return n
def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t):
    return a + (b - a) * t
def rgb(hexs):
    return np.array([int(hexs[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
def save(name, img, q=88):
    img = np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)
    if img.ndim == 3: img = img[..., ::-1]
    p = os.path.join(OUT, name)
    cv2.imwrite(p, img, [cv2.IMWRITE_WEBP_QUALITY, q] if name.endswith('webp') else [])
    print(name, img.shape, os.path.getsize(p) // 1024, 'KB')

def wood():
    # one walnut top: grain runs along x
    h, w = 1536, 3072
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = x / w, y / h
    warp = noise(h, w, 3.4, 4.0, 1.0, hi=40, seed=3)      # long lazy waves
    warp2 = noise(h, w, 2.6, 7.0, 1.0, hi=160, seed=4)
    planks = 3
    pv = v * planks; pi = np.floor(pv).astype(int); pf = pv - pi
    base = np.zeros((h, w), np.float32); tone = np.zeros((h, w), np.float32)
    centres = [0.35, 0.72, 0.18]; freq = [27, 36, 22]; tones = [0.0, -0.12, 0.09]
    for i in range(planks):
        m = pi == i
        d = (pf - centres[i]) + 0.055 * np.roll(warp, 700 * i, 1) + 0.012 * warp2
        # cathedral figure: distance to a slowly tapering heart line
        heart = np.sqrt(d * d + (0.10 + 0.07 * np.sin(u * 2 * np.pi * (1 + i % 2) + i * 2.1)) ** 2)
        base[m] = (heart * freq[i])[m]; tone[m] = tones[i]
    ring = base - np.floor(base)
    edge = .10 + .05 * np.clip(noise(h, w, 1.4, 14, 1, seed=8), -1.5, 1.5)
    ringn = np.sin(np.floor(base) * 12.9898) * 43758.5453; ringn -= np.floor(ringn)   # every year differs
    late = sm(0.25, 0.80, ring) * (1 - sm(0.80, 0.80 + .2, ring + edge * .6)) * (.35 + .75 * ringn)
    fibre = noise(h, w, 1.0, 42.0, 1.0, seed=5)
    pores = noise(h, w, 0.5, 26.0, 1.0, lo=60, seed=6)
    pores = sm(1.45, 2.6, pores) * (0.35 + 0.65 * late)
    cloud = noise(h, w, 2.4, 2.4, 1, hi=24, seed=7)
    t = 0.42 + tone - 0.25 * late + 0.085 * fibre + 0.075 * cloud
    c0, c1, c2 = rgb('2a170d'), rgb('6b4023'), rgb('a06a3c')
    t = np.clip(t, 0, 1)[..., None]
    col = np.where(t < .5, mix(c0, c1, t * 2), mix(c1, c2, t * 2 - 1))
    col *= (1 - 0.55 * pores)[..., None]
    seam = np.minimum(pf, 1 - pf) * h / planks
    col *= (0.35 + 0.65 * sm(0.5, 3.5, seam))[..., None]
    # a life's worth of wear: rings, scratches, ink
    wear = np.zeros((h, w), np.float32)
    for (cx, cy, r) in [(700, 900, 98), (770, 960, 98), (2420, 640, 104)]:
        d = np.abs(np.hypot(x - cx, y - cy) - r)
        wear += np.exp(-(d / 5.5) ** 2) * (0.5 + 0.5 * np.clip(noise(h, w, 2, hi=60, seed=int(cx)), -1, 1))
    scr = np.zeros((h, w), np.uint8)
    r2 = np.random.default_rng(9)
    for _ in range(90):
        a = r2.uniform(-.5, .5) + (np.pi / 2 if r2.random() < .15 else 0); L = r2.uniform(30, 260)
        p = r2.uniform(0, 1, 2) * [w, h]
        cv2.line(scr, tuple(int(k) for k in p), (int(p[0] + L * np.cos(a)), int(p[1] + L * np.sin(a))), int(r2.uniform(40, 170)), 1, cv2.LINE_AA)
    scr = cv2.GaussianBlur(scr, (3, 3), 0).astype(np.float32) / 255
    col = col * (1 - .28 * wear[..., None]) + scr[..., None] * np.array([.16, .11, .07], np.float32) * .55
    save('desk.webp', col, 86)
    rough = 0.44 + 0.10 * late + 0.22 * pores + 0.05 * cloud + 0.22 * wear + 0.25 * scr + 0.03 * fibre
    height = 0.5 - 0.35 * pores - 0.10 * late + 0.05 * fibre - 0.4 * (1 - sm(0.5, 5, seam)) - .25 * scr
    rm = np.dstack([height, rough, np.zeros_like(rough)])
    save('desk-rh.webp', cv2.resize(rm, (2048, 1024), interpolation=cv2.INTER_AREA), 84)

def paper():
    n = 1024
    f = noise(n, n, 1.5, lo=6, seed=21); g = noise(n, n, 0.4, lo=120, seed=22); c = noise(n, n, 3.0, hi=20, seed=23)
    fib = np.zeros((n, n), np.float32)
    lay = np.full((n, n), 128, np.uint8); r = np.random.default_rng(24)
    for _ in range(1500):                 # visible rag fibres
        p = r.uniform(0, n, 2); a = r.uniform(0, np.pi); L = r.uniform(5, 26); k = r.uniform(-.5, .5)
        pts = [(p[0] + L * s * np.cos(a + k * s), p[1] + L * s * np.sin(a + k * s)) for s in np.linspace(0, 1, 7)]
        cv2.polylines(lay, [np.int32(np.round(np.array(pts) * 8))], False, int(r.choice([96, 112, 146, 152])), 1, cv2.LINE_AA, 3)
    fib = (cv2.GaussianBlur(lay, (3, 3), 0).astype(np.float32) - 128) / 128
    t = 0.0105 * f + 0.012 * g + 0.012 * c + 0.11 * fib
    col = rgb('ebe0c6')[None, None] * (1 + t[..., None] * np.array([.9, 1.0, 1.25], np.float32))
    save('paper.webp', col, 82)

def wallpaper():
    # faded sprig pattern: a nightjar's fern habitat, drawn once and half-dropped
    S = 1024
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
    c.set_source_rgb(*rgb('4c5243')[::1]); c.paint()
    def leaf(x, y, a, L, W, col, al):
        c.save(); c.translate(x, y); c.rotate(a); c.move_to(0, 0)
        c.curve_to(L * .3, -W, L * .75, -W * .8, L, 0); c.curve_to(L * .75, W * .5, L * .3, W * .7, 0, 0)
        c.set_source_rgba(*col, al); c.fill(); c.restore()
    li, dk, og = rgb('87886a'), rgb('343c31'), rgb('9a7a4e')
    def frond(cx, cy, flip, sc):
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        pts = []
        for i in range(40):
            s = i / 39
            px = cx + flip * (math.sin(s * 2.2) * 95 - 45) * sc; py = cy + (200 - s * 400) * sc
            pts.append((px, py))
        c.set_source_rgba(*li, .75); c.set_line_width(3.0 * sc); c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.stroke()
        for i in range(3, 38, 2):
            (x0, y0), (x1, y1) = pts[i - 1], pts[i + 1]; ang = math.atan2(y1 - y0, x1 - x0); s = i / 39
            L = 78 * sc * math.sin(math.pi * (0.12 + .85 * (1 - s)) ) * .9 + 9 * sc
            leaf(pts[i][0], pts[i][1], ang + 1.05, L, 11 * sc, li, .62); leaf(pts[i][0], pts[i][1], ang - 1.05, L, 11 * sc, li, .5)
    def berry(x, y, n, sc):
        for k in range(n):
            a = k * 2.4; r = 13 * sc * math.sqrt(k)
            c.arc(x + r * math.cos(a), y + r * math.sin(a), 6.5 * sc, 0, 7); c.set_source_rgba(*og, .55); c.fill()
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            frond(256 + ox, 256 + oy, 1, 1.05); frond(768 + ox, 768 + oy, -1, 1.05)
            berry(420 + ox, 470 + oy, 7, 1); berry(604 + ox, 30 + oy, 7, 1); berry(90 + ox, 700 + oy, 5, .8); berry(934 + ox, 215 + oy, 5, .8)
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(S, S, 4)[..., 2::-1].astype(np.float32) / 255
    n1 = noise(S, S, 2.6, hi=80, seed=31); n2 = noise(S, S, .8, lo=40, seed=32)
    a = a * (1 + .05 * n1 + .035 * n2)[..., None]
    a = mix(a, np.array(rgb('4c5243')), (.25 + .12 * np.clip(n1, -1, 1))[..., None])
    save('wallpaper.webp', a, 80)

def fabric():
    S = 512; y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    k = 2 * np.pi * 64 / S
    warp = np.sin(x * k + .6 * noise(S, S, 2, hi=40, seed=41)); weft = np.sin(y * k + .6 * noise(S, S, 2, hi=40, seed=42))
    chk = ((np.floor(x * 64 / S) + np.floor(y * 64 / S)) % 2)
    hgt = np.where(chk > .5, np.abs(np.cos(x * k / 2)) * .6 + .4 * np.abs(warp), np.abs(np.cos(y * k / 2)) * .6 + .4 * np.abs(weft))
    slub = noise(S, S, 1.2, 1, 14, seed=43) + noise(S, S, 1.2, 14, 1, seed=44)
    v = .55 + .28 * hgt + .07 * slub
    save('linen.webp', v, 82)

def smudge():
    S = 1024
    a = noise(S, S, 2.2, seed=51); b = noise(S, S, 1.0, lo=30, seed=52)
    v = .5 + .16 * a + .05 * b
    lay = np.zeros((S, S), np.uint8); r = np.random.default_rng(53)
    for _ in range(420):
        p = r.uniform(0, S, 2); an = r.uniform(0, np.pi); L = r.uniform(12, 130)
        cv2.line(lay, tuple(int(q) for q in p), (int(p[0] + L * np.cos(an)), int(p[1] + L * np.sin(an))), int(r.uniform(40, 160)), 1, cv2.LINE_AA)
    v += .22 * lay.astype(np.float32) / 255
    save('smudge.webp', v, 80)

def grain():
    S = 256
    g = np.random.default_rng(61).normal(0, 1, (S, S)).astype(np.float32)
    g = cv2.GaussianBlur(np.tile(g, (3, 3)), (0, 0), .55)[S:2*S, S:2*S]; g /= g.std()
    save('grain.webp', .5 + .17 * g, 70)

def skyline():
    """Two masks for the view: R far ridge+town, G near roofs, B lit panes | R bare tree, G snow-catching tops, B street glow"""
    W, H = 2048, 1024
    def layer():
        s = cairo.ImageSurface(cairo.FORMAT_A8, W, H); return s, cairo.Context(s)
    def arr(s):
        st = s.get_stride(); return np.frombuffer(s.get_data(), np.uint8).reshape(H, st)[:, :W].astype(np.float32) / 255
    r = np.random.default_rng(71)
    # far ridge and town
    sf, c = layer(); c.set_source_rgba(1, 1, 1, 1)
    xs = np.arange(W); ridge = 470 - 46 * np.sin(xs / W * 5.2 + .6) - 24 * np.sin(xs / W * 13 + 2) - 5 * np.sin(xs / W * 57)
    c.move_to(0, H); [c.line_to(float(x), float(v)) for x, v in zip(xs, ridge)]; c.line_to(W, H); c.close_path(); c.set_source_rgba(1, 1, 1, .55); c.fill()
    sl, L = layer(); L.set_source_rgba(1, 1, 1, 1)
    c.set_source_rgba(1, 1, 1, 1); c.rectangle(0, 552, W, H); c.fill()
    x = -20; far = []
    while x < W + 20:
        w = r.uniform(26, 62); h = r.uniform(20, 74); far.append((x, w, h)); x += w * r.uniform(.8, 1.1)
    c.set_source_rgba(1, 1, 1, 1)
    for (x, w, h) in far:
        top = 560 - h; c.rectangle(x, top, w, H - top); c.fill()
        c.move_to(x - 2, top); c.line_to(x + w / 2, top - w * r.uniform(.28, .5)); c.line_to(x + w + 2, top); c.fill()
        if r.random() < .5: c.rectangle(x + w * .7, top - w * .42, 5, 18); c.fill()
        for k in range(int(r.integers(0, 4))):
            wx, wy = x + r.uniform(4, w - 8), top + r.uniform(6, 60)
            L.set_source_rgba(1, 1, 1, r.uniform(.25, .8)); L.rectangle(wx, wy, 3.2, 4.6); L.fill()
    # church
    c.rectangle(1452, 420, 34, 300); c.fill(); c.move_to(1448, 422); c.line_to(1469, 292); c.line_to(1490, 422); c.fill(); c.rectangle(1467.6, 272, 2.8, 24); c.rectangle(1462, 279, 14, 2.6); c.fill()
    L.set_source_rgba(1, 1, 1, .9); L.arc(1469, 452, 7, 0, 7); L.fill()
    # near roofs
    sn, c = layer(); c.set_source_rgba(1, 1, 1, 1); st, T = layer(); T.set_source_rgba(1, 1, 1, 1); T.set_line_width(7)
    x = -60
    while x < W + 40:
        w = r.uniform(170, 300); top = r.uniform(690, 770); pk = w * r.uniform(.22, .34); g = r.random() < .5
        c.rectangle(x, top, w, H); c.fill()
        if g:
            c.move_to(x - 9, top + 5); c.line_to(x + w / 2, top - pk); c.line_to(x + w + 9, top + 5); c.fill()
            T.move_to(x - 9, top + 3); T.line_to(x + w / 2, top - pk); T.line_to(x + w + 9, top + 3); T.stroke()
        else:
            c.move_to(x - 7, top + 5); c.line_to(x + 26, top - pk * .8); c.line_to(x + w - 26, top - pk * .8); c.line_to(x + w + 7, top + 5); c.fill()
            T.move_to(x + 24, top - pk * .8); T.line_to(x + w - 24, top - pk * .8); T.stroke()
            for d in range(2):
                dx = x + w * (.3 + .36 * d); c.rectangle(dx - 15, top - pk * .72, 30, 36); c.fill(); c.move_to(dx - 19, top - pk * .7); c.line_to(dx, top - pk * .7 - 18); c.line_to(dx + 19, top - pk * .7); c.fill()
                if r.random() < .6: L.set_source_rgba(1, 1, 1, .95); L.rectangle(dx - 8, top - pk * .60, 16, 21); L.fill()
        for k in range(int(r.integers(1, 3))):
            chx = x + w * r.uniform(.12, .85); chh = r.uniform(40, 70); cy = top - pk * .5
            c.rectangle(chx, cy - chh, 22, chh + 40); c.fill(); c.rectangle(chx - 3, cy - chh, 28, 6); c.fill(); T.rectangle(chx - 3, cy - chh - 3, 28, 5); T.fill()
            for q in range(2): c.rectangle(chx + 3 + q * 10, cy - chh - 11, 6, 12); c.fill()
        for rr in range(3):
            for cc in range(int(w // 46)):
                if r.random() < .34:
                    wx, wy = x + 18 + cc * 46, top + 28 + rr * 66
                    L.set_source_rgba(1, 1, 1, r.uniform(.5, 1)); L.rectangle(wx, wy, 20, 32); L.fill()
                    L.set_operator(cairo.OPERATOR_DEST_OUT); L.set_source_rgba(1, 1, 1, .85); L.rectangle(wx + 9, wy, 2, 32); L.rectangle(wx, wy + 14, 20, 2); L.fill(); L.set_operator(cairo.OPERATOR_OVER)
        x += w * r.uniform(.93, 1.02)
    # tree
    sb, c = layer(); c.set_source_rgba(1, 1, 1, 1); c.set_line_cap(cairo.LINE_CAP_ROUND); rt = np.random.default_rng(8)
    def branch(x, y, a, L, w, d):
        k = rt.uniform(-.28, .28); x1 = x + math.cos(a + k * .5) * L * .5; y1 = y + math.sin(a + k * .5) * L * .5
        x2 = x1 + math.cos(a + k) * L * .5; y2 = y1 + math.sin(a + k) * L * .5
        c.set_line_width(max(w, .8)); c.move_to(x, y); c.curve_to(x1, y1, x1, y1, x2, y2); c.stroke()
        if d <= 2: tips.append((x2, y2))
        if d == 0: return
        for q in range(3 if d > 3 else 2):
            branch(x2, y2, a + k + rt.uniform(-.72, .72), L * rt.uniform(.62, .86), w * rt.uniform(.5, .72), d - 1)
        if rt.random() < .5: branch(x1, y1, a + rt.choice([-1, 1]) * rt.uniform(.5, 1.0), L * .55, w * .42, max(d - 2, 0))
    tips = []
    branch(300, H + 30, -1.48, 196, 34, 8)
    # foliage: leaf clumps hung on the twigs, shaded by depth
    lf = np.zeros((H, W), np.uint8); lt = np.full((H, W), 90, np.uint8); rl = np.random.default_rng(77)
    order = sorted(tips, key=lambda t: rl.random())
    clump = noise(H, W, 2.2, lo=14, hi=70, seed=79)
    for i, (tx, ty) in enumerate(order):
        if not (0 <= ty < H and 0 <= tx < W) or clump[int(ty), int(tx)] < -.35: continue
        depth = i / len(order)
        for _ in range(2):
            a = rl.uniform(0, 180); px, py = tx + rl.normal(0, 12), ty + rl.normal(0, 10)
            sz = (int(rl.uniform(5, 10)), int(rl.uniform(2, 5)))
            cv2.ellipse(lf, (int(px), int(py)), sz, a, 0, 360, 255, -1, cv2.LINE_AA)
            tone = 20 + 190 * depth * (.35 + .65 * (1 - py / H)) + 26 * clump[int(ty), int(tx)] + rl.normal(0, 24)
            cv2.ellipse(lt, (int(px), int(py)), sz, a, 0, 360, int(np.clip(tone, 10, 250)), -1, cv2.LINE_AA)
    cl = .5 + .17 * noise(H, W, 2.9, 1, 1, seed=78)
    save('town-c.webp', cv2.GaussianBlur(np.dstack([lf / 255., lt / 255., cl]).astype(np.float32), (0, 0), .9), 84)
    # street glow
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); glow = np.zeros((H, W), np.float32)
    for (gx, gy, rad) in [(620, 720, 120), (1130, 700, 140), (1690, 730, 130), (1330, 560, 60), (880, 575, 50), (1890, 570, 60)]:
        d = np.hypot(x - gx, (y - gy) * 1.15) / rad; glow += np.exp(-d * d * 1.6) * .6 + np.exp(-(d * 9) ** 2) * 1.0
    A = np.dstack([arr(sf), arr(sn), arr(sl)]); B = np.dstack([arr(sb), arr(st), np.clip(glow, 0, 1)])
    A = cv2.GaussianBlur(A, (0, 0), .8); B = cv2.GaussianBlur(B, (0, 0), .8)
    save('town-a.webp', A, 82); save('town-b.webp', B, 82)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in [wood, paper, wallpaper, fabric, smudge, grain, skyline]:
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
