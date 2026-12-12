// Shaders for the film scene. Dimensions are in world units and are baked into
// the GLSL source, so the strip and the clips cut from it always line up.

export const STRIP_H = 3.5;
export const CELL_W = 4.9;
/** Share of the strip height used by the picture; the rest holds perforations. */
const PICTURE = 0.78;
export const CROP_H = STRIP_H * PICTURE;
export const CROP_W = (CROP_H * 9) / 16;
export const MAX_CUTS = 8;

const FRAME_W = CELL_W - 0.16;
const f = (n: number) => n.toFixed(4);

/**
 * Performers and crowd, cut out of our own artwork (docs/Landing-Page). Alpha is
 * the outline, grey is the light on the face. Three square figures on top, the
 * crowd in one strip below.
 */
export const PERFORMERS = { src: "/landing/performers.webp", width: 1920, height: 1088, figure: 640 };
const CROWD_H = PERFORMERS.height - PERFORMERS.figure;

// Shared by the strip and the clips, so a clip shows exactly the picture that
// was inside the crop window.
const ART = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uPerformers;
  const vec3 LIME = vec3(0.565, 1.0, 0.047);
  const vec3 PINK = vec3(1.0, 0.159, 1.0);
  const vec3 LIGHT = vec3(0.815, 1.0, 0.462);
  // The dark green of the palette, three times brighter: a lamp has to light the stage.
  const vec3 DEEP = vec3(0.217, 0.358, 0.026);

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // Light cone from a lamp at the top edge.
  float beam(vec2 p, vec2 lamp, float angle, float spread) {
    vec2 d = p - lamp;
    vec2 dir = vec2(sin(angle), -cos(angle));
    float along = dot(d, dir);
    float across = abs(d.x * dir.y - d.y * dir.x);
    float w = 0.012 + max(along, 0.0) * spread;
    return step(0.0, along) * (1.0 - smoothstep(0.0, w, across)) * exp(-along * 0.95);
  }

  // One texel block of the atlas. Gradients come from the caller: the frames
  // jump at their borders and would pick the wrong mip there.
  vec4 performers(vec2 uv, vec2 dx, vec2 dy) {
    return textureGrad(uPerformers, uv, dx, dy);
  }

  // The crowd stands on y = 0. Its picture mirrors at the ends, so it never stops.
  float crowd(vec2 p, vec2 dx, vec2 dy, float seed, float height) {
    const vec2 size = vec2(${f(PERFORMERS.width / PERFORMERS.height)}, ${f(CROWD_H / PERFORMERS.height)});
    float scale = size.y / height;
    p.y -= height * (0.022 * sin(uTime * 2.3 + seed + p.x * 5.0) + 0.016 * sin(uTime * 3.1 + p.x * 13.0 + seed));
    float x = abs(fract(p.x * scale / size.x * 0.5 + hash(seed)) * 2.0 - 1.0);
    float y = p.y * scale;
    vec2 k = vec2(scale / size.x, scale);
    float a = performers(vec2(x, clamp(y, 0.004, size.y - 0.006)), dx * k, dy * k).a;
    return a * step(y, size.y - 0.006);
  }

  // A performer standing on y = 0, s tall. Returns light on the face, outline
  // and a soft outline that tells how close the edge is.
  vec3 singer(vec2 p, vec2 dx, vec2 dy, float seed, float s) {
    // Two of the three were painted closer to the bottom edge: bring them up to size.
    float who = floor(hash(seed * 0.73 + 2.3) * 2.999);
    s *= who < 0.5 ? 1.0 : (who < 1.5 ? 1.28 : 1.08);
    vec2 q = p / s;
    // The body moves from the hips and breathes with the song.
    float sway = sin(uTime * 1.15 + seed);
    q.x += (0.022 * sway + 0.007 * sin(uTime * 2.6 + seed * 1.7)) * smoothstep(0.0, 0.9, q.y);
    q.y -= 0.008 * sin(uTime * 2.3 + seed) * smoothstep(0.1, 0.8, q.y);
    if (hash(seed + 9.1) > 0.5) q.x = -q.x;
    vec2 size = vec2(${f(PERFORMERS.figure / PERFORMERS.width)}, ${f(PERFORMERS.figure / PERFORMERS.height)});
    vec2 cell = clamp(vec2(q.x + 0.5, q.y), 0.004, 0.996);
    vec2 uv = vec2((who + cell.x) * size.x, 1.0 - size.y + cell.y * size.y);
    vec2 k = size / s;
    vec4 t = performers(uv, dx * k, dy * k);
    float inside = step(abs(q.x), 0.496) * step(q.y, 0.996);
    float soft = performers(uv, vec2(0.012, 0.0), vec2(0.0, 0.021)).a;
    return vec3(t.r, t.a * inside, soft);
  }

  // Dark figure: a little stage light on the face, a bright line on the outline.
  vec3 figure(vec3 col, vec3 who, vec3 key, vec3 rim) {
    float face = who.x * who.x;
    vec3 body = mix(key, rim, 0.55) * face * 0.62 + rim * pow(who.x, 5.0) * 0.5;
    body += rim * pow(clamp(1.0 - who.z, 0.0, 1.0), 1.6) * 0.75;
    return mix(col, body, who.y);
  }

  // One frame of film. uv is 0..1 inside the picture, aspect is width / height.
  vec3 picture(float cell, vec2 uv, float aspect, vec2 dx, vec2 dy) {
    float r = hash(cell * 1.37 + 3.1);
    // Neighbouring frames never use the same shot.
    float kind = mod(cell, 3.0);
    vec3 a = r < 0.34 || r >= 0.67 ? PINK : DEEP;
    vec3 b = r < 0.67 ? LIME : LIGHT;
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
    float side = hash(cell + 0.5) - 0.5;
    vec3 col = mix(a * 0.04, a * 0.20, uv.y);

    if (kind < 0.5) {
      // Wide shot: the stage.
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float swing = 0.45 * sin(uTime * 0.5 + fi * 1.9 + cell);
        col += beam(p, vec2((fi - 2.5) * 0.27, 1.04), swing, 0.10) * mix(a, b, mod(fi, 2.0)) * 0.9;
      }
      col += b * 0.5 * exp(-length((p - vec2(side * 0.5, 0.36)) * vec2(1.0, 1.5)) * 4.2);
      col = figure(col, singer(p - vec2(side * 0.5, -0.04), dx, dy, cell, 0.90), a, b);
      col *= 1.0 - 0.6 * crowd(p - vec2(0.0, 0.07), dx, dy, cell * 5.0, 0.26);
      col *= 1.0 - 0.97 * crowd(p, dx, dy, cell * 3.0, 0.34);
    } else if (kind < 1.5) {
      // Close shot: the artist against one big light.
      vec2 c = vec2(side * 0.35, 0.62);
      float d = length(p - c);
      float pulse = 0.93 + 0.07 * sin(uTime * 2.4 + cell);
      col += b * (1.0 - smoothstep(0.40 * pulse, 0.46 * pulse, d));
      col += a * 0.8 * exp(-d * 2.3);
      col = figure(col, singer(p - vec2(side * 0.35, -0.16), dx, dy, cell, 1.22), a, b);
    } else {
      // Reverse shot: thousands of phone lights.
      col += a * 0.5 * exp(-abs(uv.y - 0.72) * 5.0);
      for (int l = 0; l < 3; l++) {
        float fl = float(l);
        vec2 g = p * (7.0 + fl * 6.0) + vec2(cell * 3.7 + fl * 11.0, fl * 5.0);
        vec2 id = floor(g);
        float h = hash2(id);
        vec2 o = vec2(hash2(id + 4.2), hash2(id + 8.4)) * 0.6 - 0.3;
        float tw = 0.55 + 0.45 * sin(uTime * (1.0 + h * 2.5) + h * 40.0);
        float light = 1.0 - smoothstep(0.0, 0.24, length(fract(g) - 0.5 - o));
        col += light * step(0.45, h) * tw * mix(b, vec3(1.0), 0.4) * (1.0 - smoothstep(0.15, 0.95, uv.y));
      }
      col *= 1.0 - 0.7 * crowd(p - vec2(0.0, 0.1), dx, dy, cell * 7.0, 0.42);
      col *= 1.0 - 0.97 * crowd(p, dx, dy, cell * 5.0, 0.62);
    }

    float grain = hash2(floor(uv * vec2(420.0 * aspect, 420.0)) + floor(uTime * 14.0));
    col *= 1.0 + (grain - 0.5) * 0.28;
    vec2 v = uv - 0.5;
    return max(col, 0.0) * (1.0 - dot(v, v) * 0.85);
  }
`;

export const STRIP_VERTEX = /* glsl */ `
  attribute float aS;
  attribute vec3 aNormal;
  uniform float uTime, uPointerS, uHover;
  varying float vS;
  varying float vV;
  varying float vDepth;
  varying float vFacing;
  void main() {
    vS = aS;
    vV = uv.y;
    float wave = sin(aS * 0.55 - uTime * 0.7) * 0.16 + sin(aS * 1.3 + uTime * 0.45) * 0.05;
    float near = (aS - uPointerS) / 1.9;
    float lift = exp(-near * near) * 0.6 * uHover;
    vec4 mv = modelViewMatrix * vec4(position + aNormal * (wave + lift), 1.0);
    vDepth = -mv.z;
    vFacing = abs(dot(normalize(normalMatrix * aNormal), normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;

export const STRIP_FRAGMENT = /* glsl */ `
  ${ART}
  uniform float uScroll, uHover, uCropX, uCamera;
  uniform vec2 uCuts[${MAX_CUTS}];
  varying float vS;
  varying float vV;
  varying float vDepth;
  varying float vFacing;

  float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float x = vS + uScroll;
    float y = (vV - 0.5) * ${f(STRIP_H)};

    // Perforations are real holes.
    float edge = ${f(STRIP_H / 2)} - abs(y);
    if (box(vec2(mod(x, 0.49) - 0.245, edge - 0.19), vec2(0.115, 0.085), 0.035) < 0.0) discard;

    // So are the clips already cut out.
    float burn = 0.0;
    for (int i = 0; i < ${MAX_CUTS}; i++) {
      float open = uCuts[i].y;
      if (open <= 0.0) continue;
      float d = box(vec2(x - uCuts[i].x, y), vec2(${f(CROP_W / 2)} * open, ${f(CROP_H / 2)}), 0.05);
      if (d < 0.0) discard;
      burn = max(burn, exp(-d * 20.0));
    }

    float cell = floor(x / ${f(CELL_W)});
    float cx = fract(x / ${f(CELL_W)}) * ${f(CELL_W)} - ${f(CELL_W / 2)};
    float frame = box(vec2(cx, y), vec2(${f(FRAME_W / 2)}, ${f(CROP_H / 2)}), 0.07);

    // Size of one pixel in picture units, the same on both sides of a frame border.
    vec2 at = vec2(x, y) / ${f(CROP_H)};
    vec2 dx = dFdx(at), dy = dFdy(at);
    vec3 col = vec3(0.004, 0.004, 0.007);
    if (frame < 0.0) {
      vec2 uv = vec2(cx / ${f(FRAME_W)} + 0.5, y / ${f(CROP_H)} + 0.5);
      col = picture(cell, uv, ${f(FRAME_W / CROP_H)}, dx, dy);
    }

    // Crop window: around it the film goes dark and grey.
    float crop = box(vec2(x - uCropX, y), vec2(${f(CROP_W / 2)}, ${f(CROP_H / 2)}), 0.05);
    float outside = smoothstep(0.0, 0.05, crop);
    float grey = dot(col, vec3(0.3, 0.6, 0.1));
    col = mix(col, vec3(grey) * 0.3, outside * uHover * exp(-max(crop, 0.0) * 0.34));
    vec2 q = abs(vec2(x - uCropX, y));
    float corner = step(${f(CROP_W / 2 - 0.36)}, q.x) * step(${f(CROP_H / 2 - 0.36)}, q.y);
    float bracket = (1.0 - smoothstep(0.03, 0.055, abs(crop + 0.01))) * corner;
    col = mix(col, LIME, bracket);

    col += LIME * burn * 0.6;
    // Sheen on the celluloid, stronger where the strip turns away.
    col += vec3(0.20, 0.22, 0.45) * pow(1.0 - vFacing, 2.5) * 0.4;
    float haze = smoothstep(uCamera - 0.5, uCamera + 9.0, vDepth);
    col = mix(col, vec3(0.0033, 0.0033, 0.0048), haze * 0.94);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CLIP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CLIP_FRAGMENT = /* glsl */ `
  ${ART}
  uniform float uCell, uCenter, uFlash, uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 size = vec2(${f(CROP_W)}, ${f(CROP_H)});
    vec2 p = (vUv - 0.5) * size;
    vec2 q = abs(p) - size * 0.5 + 0.12;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
    if (d > 0.0) discard;
    vec2 uv = vec2((uCenter + p.x) / ${f(FRAME_W)} + 0.5, vUv.y);
    vec3 col = picture(uCell, uv, ${f(FRAME_W / CROP_H)}, dFdx(p) / ${f(CROP_H)}, dFdy(p) / ${f(CROP_H)});
    col = mix(col, LIME, smoothstep(-0.045, -0.03, d));
    col = mix(col, vec3(1.0), uFlash);
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;
