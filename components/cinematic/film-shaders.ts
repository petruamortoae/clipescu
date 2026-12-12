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

// Shared by the strip and the clips, so a clip shows exactly the picture that
// was inside the crop window. Everything is drawn here: no photos, no rights.
const ART = /* glsl */ `
  uniform float uTime;
  const vec3 LIME = vec3(0.565, 1.0, 0.047);
  const vec3 VIOLET = vec3(0.30, 0.15, 1.0);
  const vec3 RED = vec3(1.0, 0.10, 0.13);
  const vec3 AMBER = vec3(1.0, 0.45, 0.03);

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float capsule(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }
  float solid(float d, float soft) { return 1.0 - smoothstep(-soft, soft, d); }

  // Light cone from a lamp at the top edge.
  float beam(vec2 p, vec2 lamp, float angle, float spread) {
    vec2 d = p - lamp;
    vec2 dir = vec2(sin(angle), -cos(angle));
    float along = dot(d, dir);
    float across = abs(d.x * dir.y - d.y * dir.x);
    float w = 0.012 + max(along, 0.0) * spread;
    return step(0.0, along) * (1.0 - smoothstep(0.0, w, across)) * exp(-along * 0.95);
  }

  // Heads and raised hands along the bottom edge.
  float crowd(vec2 p, float seed, float level, float size) {
    float id = floor(p.x / size);
    float m = 0.0;
    for (int i = -1; i <= 1; i++) {
      float k = id + float(i);
      float r = hash(k + seed);
      float bob = 0.012 * sin(uTime * (2.2 + r) + r * 6.28);
      vec2 c = vec2((k + 0.5) * size, level + r * size * 0.55 + bob);
      m = max(m, solid(length(p - c) - size * 0.36, 0.008));
      m = max(m, solid(capsule(p, c - vec2(0.0, size * 0.75), c - vec2(0.0, size * 2.4), size * 0.5), 0.008));
      if (r > 0.72) {
        m = max(m, solid(capsule(p, c, c + vec2(size * (r - 0.86) * 2.0, size * 1.5), size * 0.11), 0.007));
      }
    }
    return m;
  }

  float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
  }
  // Smooth union: joints melt together like cloth instead of sticks.
  float blend(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  // Signed distance to the artist. Every other one wears a cap.
  float singer(vec2 p, float seed, float s) {
    p /= s;
    if (hash(seed + 9.1) > 0.5) p.x = -p.x;
    float sway = sin(uTime * 1.3 + seed);
    p.x += 0.03 * sway * smoothstep(-0.5, 0.6, p.y);
    vec2 head = vec2(0.012, 0.475 + 0.006 * sin(uTime * 2.6 + seed));

    float body = limb(p, vec2(0.0, 0.27), vec2(0.012, 0.03), 0.088, 0.066);
    body = blend(body, capsule(p, vec2(-0.082, 0.312), vec2(0.082, 0.312), 0.034), 0.05);
    body = blend(body, capsule(p, vec2(0.004, 0.40), vec2(0.0, 0.33), 0.026), 0.035);
    // Open jacket, wide stance.
    body = blend(body, limb(p, vec2(-0.055, 0.2), vec2(-0.098, -0.03), 0.05, 0.034), 0.03);
    body = blend(body, limb(p, vec2(0.06, 0.2), vec2(0.108, -0.02), 0.05, 0.032), 0.03);
    body = blend(body, limb(p, vec2(-0.03, -0.01), vec2(-0.085, -0.31), 0.064, 0.044), 0.03);
    body = blend(body, limb(p, vec2(-0.085, -0.31), vec2(-0.125, -0.7), 0.044, 0.036), 0.02);
    body = blend(body, limb(p, vec2(0.045, -0.01), vec2(0.125, -0.30), 0.062, 0.043), 0.03);
    body = blend(body, limb(p, vec2(0.125, -0.30), vec2(0.135, -0.7), 0.043, 0.036), 0.02);

    // Microphone arm.
    body = blend(body, limb(p, vec2(0.098, 0.305), vec2(0.192, 0.212), 0.037, 0.029), 0.03);
    body = blend(body, limb(p, vec2(0.192, 0.212), vec2(0.098, 0.395), 0.029, 0.021), 0.02);
    float mic = min(length(p - vec2(0.077, 0.438)) - 0.021, capsule(p, vec2(0.085, 0.42), vec2(0.112, 0.355), 0.011));
    // The other arm conducts the crowd.
    vec2 hand = vec2(-0.215 + 0.05 * sway, 0.625);
    body = blend(body, limb(p, vec2(-0.098, 0.31), vec2(-0.19, 0.425), 0.037, 0.028), 0.03);
    body = blend(body, limb(p, vec2(-0.19, 0.425), hand, 0.028, 0.018), 0.02);
    body = blend(body, limb(p, hand, hand + vec2(0.012, 0.045), 0.02, 0.008), 0.015);

    vec2 q = p - head;
    float face = blend(length(q * vec2(1.16, 1.0)) - 0.066, length(q - vec2(0.012, -0.034)) - 0.04, 0.02);
    if (hash(seed + 2.3) > 0.5) {
      face = min(face, capsule(q, vec2(-0.01, 0.042), vec2(0.012, 0.042), 0.047));
      face = min(face, capsule(q, vec2(0.03, 0.034), vec2(0.112, 0.022), 0.009));
    } else {
      // Long hair, always a beat behind the body.
      float lag = 0.03 * sin(uTime * 1.3 + seed - 0.7);
      face = blend(face, limb(q, vec2(-0.012, 0.022), vec2(-0.052, -0.05), 0.073, 0.05), 0.02);
      face = blend(face, limb(q, vec2(-0.052, -0.05), vec2(-0.095 - lag, -0.20), 0.05, 0.014), 0.03);
    }
    return min(min(body, face), mic) * s;
  }

  // Black figure with light catching its outline.
  vec3 figure(vec3 col, float d, vec3 rim) {
    col *= 1.0 - 0.985 * solid(d, 0.004);
    float line = smoothstep(-0.016, -0.002, d) * (1.0 - smoothstep(-0.002, 0.004, d));
    return col + rim * line * 0.55;
  }

  // One frame of film. uv is 0..1 inside the picture, aspect is width / height.
  vec3 picture(float cell, vec2 uv, float aspect) {
    float r = hash(cell * 1.37 + 3.1);
    // Neighbouring frames never use the same shot.
    float kind = mod(cell, 3.0);
    vec3 a = r < 0.34 ? VIOLET : (r < 0.67 ? RED : vec3(0.03, 0.22, 0.95));
    vec3 b = r < 0.34 ? LIME : (r < 0.67 ? AMBER : vec3(0.55, 0.75, 1.0));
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
      col = figure(col, singer(p - vec2(side * 0.5, 0.40), cell, 0.56), b);
      col *= 1.0 - 0.97 * crowd(p, cell * 3.0, 0.03, 0.105);
    } else if (kind < 1.5) {
      // Close shot: the artist against one big light.
      vec2 c = vec2(side * 0.35, 0.62);
      float d = length(p - c);
      float pulse = 0.93 + 0.07 * sin(uTime * 2.4 + cell);
      col += b * (1.0 - smoothstep(0.40 * pulse, 0.46 * pulse, d));
      col += a * 0.8 * exp(-d * 2.3);
      col = figure(col, singer(p - vec2(side * 0.35, 0.16), cell, 1.15), b);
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
      col *= 1.0 - 0.97 * crowd(p, cell * 5.0, 0.07, 0.17);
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

    vec3 col = vec3(0.004, 0.004, 0.007);
    if (frame < 0.0) {
      vec2 uv = vec2(cx / ${f(FRAME_W)} + 0.5, y / ${f(CROP_H)} + 0.5);
      col = picture(cell, uv, ${f(FRAME_W / CROP_H)});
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
    vec3 col = picture(uCell, uv, ${f(FRAME_W / CROP_H)});
    col = mix(col, LIME, smoothstep(-0.045, -0.03, d));
    col = mix(col, vec3(1.0), uFlash);
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;
