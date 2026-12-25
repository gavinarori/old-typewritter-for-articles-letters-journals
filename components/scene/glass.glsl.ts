export const glassVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/**
 * The view, the weather and the glass, in one pass. The town is two mask
 * textures; every colour and every kind of weather is a uniform, which is what
 * lets one evening dissolve into another.
 */
export const glassFragment = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform sampler2D tA, tB, tN;
uniform float uTime, uSky, uCloud, uFog, uPanes, uStreet, uStars, uLeaves, uRain, uSnow, uSettled, uFrost, uWet, uSun, uMoon, uFlash, uLamp, uSway;
uniform vec3 uSkyTop, uSkyLow, uCloudTint, uFar, uNear, uHaze, uTree, uLampColor;
uniform vec2 uDisc, uLampAt;
uniform vec4 uPane; // left, sill, pane width, pane height

float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec3 h3(vec2 p) { float a = h2(p); return vec3(a, h2(p + a + 1.7), h2(p + a + 9.2)); }
float noise(vec2 p) { return texture2D(tN, p).b; }

vec3 view(vec2 q, float blur) {
  vec2 uv = vec2((q.x + 20.0) / 40.0, clamp((q.y + 4.0) / 20.0, 0.002, 0.998));
  float inFrame = step(q.y, 15.8);
  // sky
  float up = smoothstep(3.0, 21.0, q.y);
  vec3 sky = mix(uSkyLow, uSkyTop, pow(up, 0.75)) * uSky;
  vec2 drift = vec2(uTime * 0.0011, uTime * 0.0002);
  float c = noise(q * vec2(0.012, 0.03) + drift) * 0.62 + noise(q * vec2(0.031, 0.07) - drift * 1.7 + 0.37) * 0.38;
  float cover = smoothstep(0.66 - uCloud * 0.34, 0.92 - uCloud * 0.22, c);
  float lit = smoothstep(0.35, 0.8, noise(q * vec2(0.014, 0.034) + drift + vec2(0.012, 0.02)));
  // moon and sun live behind the cloud
  vec2 d = q - uDisc;
  float r = length(d);
  float face = smoothstep(1.08, 0.96, r);
  float seas = 0.62 + 0.38 * smoothstep(0.36, 0.6, noise(d * 0.05 + 0.4));
  vec3 moon = vec3(1.0, 0.95, 0.84) * (face * seas * 1.25 + exp(-r * 0.7) * 0.2 + exp(-r * 0.2) * 0.07);
  vec2 sg = q * 2.6; vec2 si = floor(sg); vec3 sh = h3(si);
  float star = step(0.93, sh.z) * smoothstep(0.13, 0.0, length(fract(sg) - 0.2 - 0.6 * sh.xy)) * (0.55 + 0.45 * sin(uTime * (1.0 + sh.x * 2.0) + sh.y * 40.0));
  sky += uStars * star * 0.8 * up;
  sky += uMoon * moon * (1.0 - cover * 0.72);
  vec3 cl = uCloudTint * uSky * mix(0.6, 1.08, lit);
  cl += uMoon * uCloudTint * exp(-r * 0.3) * 1.3;
  sky = mix(sky, cl, cover * mix(0.72, 0.95, uCloud));
  sky += uSun * vec3(1.0, 0.82, 0.6) * (exp(-r * 0.24) * 1.5 + exp(-r * 0.07) * 0.5);
  float bolt = uFlash * (0.5 + 0.9 * lit) * exp(-abs(q.x + 7.0) * 0.06);
  sky += vec3(0.55, 0.65, 0.9) * bolt * 1.8;

  // town
  vec4 A = texture2D(tA, uv, blur), B = texture2D(tB, uv, blur);
  vec4 Aw = texture2D(tA, uv, blur + 3.6);
  float fog = uFog;
  vec3 haze = uHaze * uSky;
  vec3 col = sky;
  float mist = 0.62 + 0.38 * noise(vec2(q.x * 0.012 + uTime * 0.0016, q.y * 0.03));
  col = mix(col, haze, fog * 0.6 * smoothstep(13.0, 4.0, q.y) * mist);
  vec3 lampGold = vec3(1.0, 0.56, 0.2);
  vec3 far = mix(uFar * uSky, haze, fog * 0.62);
  col = mix(col, far, A.r * inFrame);
  col += lampGold * A.b * (1.0 - step(0.5, A.g)) * uPanes * 0.7;
  float depth = smoothstep(4.2, -3.0, q.y);
  vec3 near = uNear * uSky * (0.82 + 0.36 * noise(q * 0.05)) + bolt * 0.05;
  near = mix(near, haze, fog * 0.26 * mist * (1.0 - depth * 0.4));
  // settled snow: thick on ridges, thinner on the slopes
  float white = uSettled * clamp(B.g * 1.1 + smoothstep(0.35, 0.75, noise(q * vec2(0.05, 0.16))) * 0.42, 0.0, 1.0);
  near = mix(near, uCloudTint * uSky * 1.05, white * 0.72);
  col = mix(col, near, A.g * inFrame);
  float flick = 0.9 + 0.1 * sin(uTime * 1.3 + floor(q.x * 0.7) * 5.0);
  col += lampGold * A.b * A.g * uPanes * flick * 1.05;
  col += lampGold * Aw.b * uPanes * 0.42;
  col += vec3(1.0, 0.6, 0.27) * B.b * uStreet * mix(0.5, 1.0, fog) * 0.75;

  // the tree: bare wood, then leaf where the season allows
  vec2 sway = vec2(sin(uTime * 0.7 + q.y * 0.4) * 0.0016 + sin(uTime * 1.9 + q.y) * 0.0006, 0.0) * uSway * smoothstep(0.0, 14.0, q.y);
  float wood = texture2D(tB, uv + sway, blur).r;
  vec2 flutter = sway * 1.6 + vec2(sin(uTime * 2.3 + q.x * 3.0 + q.y * 2.0), cos(uTime * 1.9 + q.x * 2.4)) * 0.0005 * uSway;
  vec4 F = texture2D(tN, uv + flutter, blur + 0.3);
  float leaf = smoothstep(0.18, 0.6, F.r) * smoothstep(0.98 - uLeaves, 1.2 - uLeaves, F.g * 0.8 + 0.2);
  vec3 leafCol = uTree * uSky * mix(0.35, 2.1, F.g * F.g) + uSun * vec3(0.5, 0.52, 0.16) * uSky * pow(F.g, 3.0) * 0.8;
  vec3 bark = mix(uTree * uSky * 0.4, uHaze * uSky, fog * 0.18);
  bark = mix(bark, uCloudTint * uSky, uSettled * 0.35);
  col = mix(col, bark, wood * inFrame * 0.94);
  col = mix(col, leafCol, leaf * inFrame);
  return col;
}

// ——— water on the inside of the eye's reach: beads, and runs that gather them ———
float beads(vec2 p, float cell, float t, float amt) {
  vec2 g = p / cell; vec2 id = floor(g); vec3 h = h3(id);
  vec2 f = fract(g) - 0.5 - (h.xy - 0.5) * 0.6;
  float life = fract(t * (0.03 + 0.05 * h.x) + h.z * 7.0);
  float r = (0.12 + 0.24 * h.y) * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.72, life);
  return step(1.0 - amt, h.z) * smoothstep(r, r * 0.2, length(f * vec2(1.0, 0.86)));
}
vec2 runs(vec2 p, float w, float t, float amt) {
  float col = floor(p.x / w);
  float r = h1(col + w * 17.0);
  float H = w * 5.6;
  float y = p.y / H + t * (0.045 + 0.075 * r) + r * 19.0;
  float row = floor(y);
  vec3 h = h3(vec2(col, row) + w);
  float on = step(1.0 - amt, h.z);
  float ph = fract(t * (0.10 + 0.1 * h.x) + h.y * 9.0);
  // hangs, then lets go
  float slip = (smoothstep(0.0, 0.72, ph) * 0.3 + smoothstep(0.72, 0.94, ph) * 0.7) * (1.0 - smoothstep(0.94, 1.0, ph));
  float fy = (fract(y) - 0.5 + (slip - 0.5) * 0.62) * H;
  float wob = sin(p.y * 2.7 + col) * 0.09 + sin(p.y * 6.1 + col * 3.0) * 0.035;
  float fx = p.x - (col + 0.5 + (h.x - 0.5) * 0.45) * w - wob * w;
  float head = smoothstep(w * 0.19, w * 0.05, length(vec2(fx, fy * (fy > 0.0 ? 0.55 : 0.95))));
  float tail = smoothstep(0.0, w * 0.2, fy) * smoothstep(H * 0.52, 0.0, fy);
  float track = smoothstep(w * 0.12, w * 0.03, abs(fx)) * tail;
  float bd = fract(p.y / (w * 0.52)) - 0.5;
  float left = smoothstep(w * 0.1, w * 0.02, length(vec2(fx * 1.2, bd * w * 0.5))) * tail;
  return vec2(max(head, left * 0.6), track) * on;
}
vec2 water(vec2 p, float t, float a) {
  vec2 A = runs(p, 0.92, t, 0.62 * a), B = runs(p + 7.7, 0.57, t * 1.25, 0.5 * a);
  float s = beads(p, 0.34, t, 0.5 * a) * 0.8 + beads(p + 3.3, 0.17, t, 0.42 * a) * 0.5;
  float clear = max(A.y, B.y);
  return vec2(max(max(A.x, B.x), s * (1.0 - clear)), max(clear, max(A.x, B.x)));
}

void main() {
  vec2 w = vWorld.xy;
  vec3 cam = cameraPosition;
  float dist = cam.z - vWorld.z;
  vec2 q = w + (w - cam.xy) * (13.0 / dist);
  q.y += 0.6;

  vec2 pc = vec2((w.x - uPane.x) / uPane.z, (w.y - uPane.y) / uPane.w);
  vec2 pf = fract(pc);
  vec2 pin = min(pf, 1.0 - pf) * uPane.zw;     // inches from the glazing bars
  float seed = h2(floor(pc) + 3.0);
  q += (vec2(noise(w * 0.018 + seed), noise(w * 0.018 + seed + 0.5)) - 0.5) * 0.55;  // old glass is never flat

  float blur = 1.35;
  float clear = 0.0, spec = 0.0;
  if (uWet > 0.01) {
    float t = uTime;
    vec2 e = vec2(0.03, 0.0);
    vec2 c0 = water(w, t, uWet);
    float nx = water(w + e.xy, t, uWet).x - c0.x, ny = water(w + e.yx, t, uWet).x - c0.x;
    vec2 n = vec2(nx, ny);
    q += -n * 3.4;
    clear = c0.y;
    blur = mix(1.35, 2.4, uWet * (1.0 - clear * 0.92));
    spec = pow(clamp(dot(normalize(vec3(-n * 1.6, 0.5)), normalize(vec3(0.35, 0.75, 0.6))), 0.0, 1.0), 40.0) * smoothstep(0.1, 0.5, c0.x) * 0.55;
  }
  float mistEdge = uWet * (1.0 - clear) * smoothstep(3.4, 0.2, min(pin.x, pf.y * uPane.w)) * 0.35;

  vec3 col = view(q, blur);

  // rain in the air
  if (uRain > 0.01) {
    float rain = 0.0;
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      vec2 g = vec2(q.x * (2.6 + k * 1.7) + q.y * 0.16, q.y * (0.11 + k * 0.03));
      float cx = floor(g.x), s = h1(cx + k * 31.0);
      float yy = fract(g.y + uTime * (1.35 + s * 0.6) + s * 13.0);
      rain += smoothstep(0.42, 0.5, fract(g.x)) * smoothstep(0.62, 0.5, fract(g.x)) * smoothstep(0.0, 0.25, yy) * smoothstep(0.5, 0.25, yy) * (0.5 - k * 0.12) * step(0.35, h1(s * 91.0));
    }
    col += (uHaze * uSky * 0.55 + uFlash * 0.25 + vec3(0.02)) * rain * uRain;
  }
  // snow, in three depths
  if (uSnow > 0.01) {
    float fl = 0.0;
    for (int i = 0; i < 4; i++) {
      float k = float(i), sc = 0.55 + k * 0.55;
      vec2 g = q * sc + vec2(sin(uTime * 0.35 + k + q.y * 0.3) * 0.32 + uTime * 0.06, uTime * (0.42 + 0.08 * k));
      vec2 id = floor(g); vec3 h = h3(id + k * 17.0);
      float r = 0.05 + 0.06 * h.z;
      fl += smoothstep(r * 1.7, r * 0.3, length(fract(g) - 0.18 - 0.64 * h.xy)) * step(0.36, h.z) * (0.95 - 0.16 * k);
    }
    col = mix(col, uCloudTint * uSky * 1.5 + 0.1, clamp(fl * uSnow * 0.75, 0.0, 0.9));
  }

  col = mix(col, uHaze * uSky * 0.95, mistEdge);
  col += spec * uWet * (uHaze * uSky * 1.6 + 0.05 + uLampColor * uLamp * 0.5);

  // snow lodged on the bars, and frost climbing from the corners
  float heap = uSettled * smoothstep(0.03, -0.12, pf.y * uPane.w - 0.42 - 0.5 * noise(vec2(w.x * 0.045 + seed, seed)) - 0.25 * pow(abs(pf.x - 0.5) * 2.0, 3.0));
  col = mix(col, uCloudTint * uSky * (1.0 + 0.2 * noise(w * 0.3)) + uLampColor * uLamp * 0.05, heap);
  if (uFrost > 0.01) {
    float corner = length(max(vec2(0.0), 1.0 - vec2(pin.x / (uPane.z * 0.42), pin.y / (uPane.w * 0.36))));
    float fern = noise(w * 0.16 + seed) * 0.5 + abs(noise(w * vec2(0.42, 0.3) + noise(w * 0.1) * 0.5) - 0.5) * 1.1;
    float fr = smoothstep(0.62, 1.32, corner * 0.95 + fern * 0.6) * uFrost;
    col = mix(col, uCloudTint * uSky * (0.85 + 0.5 * fern) + uLampColor * uLamp * 0.035, fr * 0.62);
  }

  // the lamp, seen in the dark glass
  vec2 ld = w - uLampAt;
  float rf = exp(-dot(ld, ld) * 0.42) * 0.85 + exp(-length(ld) * 0.34) * 0.13;
  col += uLampColor * uLamp * rf * 0.34 * (1.0 - clear * 0.4);
  // grime and the shadow of the putty line
  col *= 0.86 + 0.14 * smoothstep(0.0, 0.5, min(pin.x, pin.y));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
