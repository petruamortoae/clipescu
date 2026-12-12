import * as THREE from "three";
import {
  CELL_W,
  CLIP_FRAGMENT,
  CLIP_VERTEX,
  CROP_H,
  CROP_W,
  MAX_CUTS,
  PERFORMERS,
  STRIP_FRAGMENT,
  STRIP_H,
  STRIP_VERTEX,
} from "./film-shaders";

/**
 * "The cut": one long strip of film runs through the scene. The pointer is a
 * 9:16 crop window on it, a click cuts that window out as a vertical clip and
 * leaves a real hole in the strip, a drag scrubs the film.
 *
 * Plain Three.js, no React. FilmStage owns the lifecycle.
 */

const DECK_SIZE = 5;
const BASE_SPEED = 0.42;
const FOV = 32;
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

type Clip = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  from: THREE.Vector3;
  fromRotation: THREE.Quaternion;
  age: number;
  /** Position in the deck, 0 is the newest. */
  slot: number;
  /** Eased slot, so the deck reshuffles smoothly. */
  shownSlot: number;
};

export type FilmSceneOptions = {
  canvas: HTMLCanvasElement;
  performers: THREE.Texture;
  reducedMotion: boolean;
  onCut: (total: number) => void;
  onContextLost: () => void;
};

/** Artwork of the people in the film. Wait for it: without it the frames are empty. */
export const loadPerformers = () => new THREE.TextureLoader().loadAsync(PERFORMERS.src);

const clamp = THREE.MathUtils.clamp;
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 4);

export class FilmScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private strip: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private curve: THREE.CatmullRomCurve3;
  private length: number;
  private time = { value: 4 };
  private performers: { value: THREE.Texture };
  private clips: Clip[] = [];
  private cuts = Array.from({ length: MAX_CUTS }, () => new THREE.Vector2(0, 0));
  private nextCut = 0;
  private total = 0;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(0, 0);
  private look = new THREE.Vector2(0, 0);
  private hovering = false;
  private scrubbing = false;
  private velocity = BASE_SPEED;
  private targetS: number;

  private frame = 0;
  private last = 0;
  private running = false;
  private portrait = false;
  private cameraZ = 12.5;

  constructor(private options: FilmSceneOptions) {
    const { canvas, performers } = options;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    canvas.addEventListener("webglcontextlost", this.handleContextLost);

    performers.generateMipmaps = true;
    performers.minFilter = THREE.LinearMipmapLinearFilter;
    performers.anisotropy = 4;
    this.performers = { value: performers };

    // Comes in from the dark on the left, passes close to the camera and
    // rolls away to the right.
    this.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-15, -1.4, -9),
      new THREE.Vector3(-9.5, 0.2, -3.2),
      new THREE.Vector3(-4.2, 1.2, 0.2),
      new THREE.Vector3(1.2, 1.45, 0.9),
      new THREE.Vector3(6.4, 1.9, -1.2),
      new THREE.Vector3(11, 3.6, -5.6),
      new THREE.Vector3(14, 6.4, -12),
    ]);
    this.length = this.curve.getLength();
    this.targetS = this.length * 0.5;

    this.strip = new THREE.Mesh(
      this.buildStrip(),
      new THREE.ShaderMaterial({
        vertexShader: STRIP_VERTEX,
        fragmentShader: STRIP_FRAGMENT,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: this.time,
          uPerformers: this.performers,
          // Far from zero, so scrubbing back never reaches negative frames.
          uScroll: { value: CELL_W * 300 },
          uPointerS: { value: this.targetS },
          uCropX: { value: this.targetS + CELL_W * 300 },
          uHover: { value: 0.85 },
          uCamera: { value: this.cameraZ },
          uCuts: { value: this.cuts },
        },
      }),
    );
    this.strip.frustumCulled = false;
    this.scene.add(this.strip);
  }

  /** Position, direction, width axis and normal at distance s along the curve. */
  private basis(s: number) {
    const t = clamp(s / this.length, 0, 1);
    const point = this.curve.getPointAt(t);
    const tangent = this.curve.getTangentAt(t);
    const up = new THREE.Vector3(0, 1, 0);
    up.addScaledVector(tangent, -up.dot(tangent)).normalize();
    up.applyAxisAngle(tangent, (t - 0.5) * 1.1 - 0.06);
    const normal = new THREE.Vector3().crossVectors(tangent, up).normalize();
    return { point, tangent, up, normal };
  }

  private buildStrip() {
    const along = 260;
    const across = 8;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const distances: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= along; i++) {
      const s = (i / along) * this.length;
      const { point, up, normal } = this.basis(s);
      for (let j = 0; j <= across; j++) {
        const v = j / across;
        const p = point.clone().addScaledVector(up, (v - 0.5) * STRIP_H);
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(i / along, v);
        distances.push(s);
        if (i < along && j < across) {
          const a = i * (across + 1) + j;
          const b = a + across + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aNormal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute("aS", new THREE.Float32BufferAttribute(distances, 1));
    geometry.setIndex(index);
    return geometry;
  }

  resize(width: number, height: number) {
    if (!width || !height) return;
    this.portrait = width / height < 0.85;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.portrait ? 1.5 : 1.75));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.cameraZ = this.portrait ? 17 : 12.5;
    this.camera.updateProjectionMatrix();
    this.strip.material.uniforms.uCamera.value = this.cameraZ;
    if (!this.running) this.renderOnce();
  }

  /** Pointer in normalized device coordinates, or null when it leaves. */
  setPointer(point: { x: number; y: number } | null) {
    this.hovering = point !== null;
    if (point) this.pointer.set(point.x, point.y);
    if (!this.running) this.renderOnce();
  }

  startScrub() {
    this.scrubbing = true;
    this.velocity = 0;
  }

  /** dx is a fraction of the viewport width. */
  scrub(dx: number, dt: number) {
    const distance = -dx * 2 * HALF_FOV_TAN * this.cameraZ * this.camera.aspect;
    this.strip.material.uniforms.uScroll.value += distance;
    this.velocity = clamp(distance / Math.max(dt, 0.008), -14, 14);
    if (!this.running) this.renderOnce();
  }

  endScrub() {
    this.scrubbing = false;
  }

  cut() {
    const u = this.strip.material.uniforms;
    // A tap moves the pointer and cuts in the same instant: aim first.
    if (this.hovering) this.updateCrop(1);

    // Already cut here: advance to the next whole window instead of
    // producing two clips that share a picture.
    for (let tries = 0; tries < MAX_CUTS * 3 && this.overlapsCut(u.uCropX.value); tries++) {
      u.uScroll.value += CROP_W;
      this.updateCrop(1);
    }

    const x = u.uCropX.value as number;
    const cell = Math.floor(x / CELL_W);
    const { point, tangent, up, normal } = this.basis(x - (u.uScroll.value as number));
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CROP_W, CROP_H),
      new THREE.ShaderMaterial({
        vertexShader: CLIP_VERTEX,
        fragmentShader: CLIP_FRAGMENT,
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: {
          uTime: this.time,
          uPerformers: this.performers,
          uCell: { value: cell },
          uCenter: { value: x - (cell + 0.5) * CELL_W },
          uFlash: { value: 1 },
          uOpacity: { value: 1 },
        },
      }),
    );
    const from = point.clone().addScaledVector(normal, 0.5);
    mesh.position.copy(from);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent, up, normal));
    this.scene.add(mesh);

    for (const clip of this.clips) clip.slot += 1;
    this.clips.unshift({
      mesh,
      from,
      fromRotation: mesh.quaternion.clone(),
      age: 0,
      slot: 0,
      shownSlot: 0,
    });

    this.cuts[this.nextCut].set(x, 0.01);
    this.nextCut = (this.nextCut + 1) % MAX_CUTS;
    this.total += 1;
    this.options.onCut(this.total);

    if (!this.running) {
      // Motion is paused or reduced: show the result without the flight.
      this.updateClips(10);
      this.renderOnce();
    }
  }

  private overlapsCut(x: number) {
    return this.cuts.some((cut) => cut.y > 0 && Math.abs(cut.x - x) < CROP_W * 0.6);
  }

  /** Where the cut clips fan out, in front of the strip. */
  private deckTarget(slot: number) {
    const z = 2.6;
    const halfH = HALF_FOV_TAN * (this.cameraZ - z);
    const halfW = halfH * this.camera.aspect;
    const fan = slot - 1.2;
    const scale = this.portrait ? 0.5 : 0.66;
    const anchorX = halfW * (this.portrait ? 0.5 : 0.76);
    const anchorY = halfH * (this.portrait ? 0.1 : -0.46) + this.cameraY();
    return {
      position: new THREE.Vector3(
        anchorX - fan * 0.62 * scale,
        anchorY - Math.abs(fan) * 0.13 * scale,
        z - slot * 0.14,
      ),
      rotation: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-this.look.y * 0.22, this.look.x * 0.32, fan * 0.13),
      ),
      scale,
    };
  }

  private updateClips(dt: number) {
    const ease = 1 - Math.exp(-dt * 9);
    for (const clip of [...this.clips]) {
      clip.age += dt;
      clip.shownSlot += (clip.slot - clip.shownSlot) * ease;
      const u = clip.mesh.material.uniforms;
      u.uFlash.value = Math.max(0, 1 - clip.age / 0.22) * 0.9;

      // Pops towards the camera first, then flies to the deck.
      const pop = easeOut(clip.age / 0.4);
      const fly = easeOut((clip.age - 0.32) / 0.75);
      const deck = this.deckTarget(clip.shownSlot);
      const near = clip.from.clone().lerp(new THREE.Vector3(clip.from.x * 0.7, 0.4, 4), 0.55);
      clip.mesh.position.copy(clip.from).lerp(near, pop).lerp(deck.position, fly);
      clip.mesh.quaternion
        .copy(clip.fromRotation)
        .slerp(new THREE.Quaternion(), pop)
        .slerp(deck.rotation, fly);
      clip.mesh.scale.setScalar(THREE.MathUtils.lerp(1 + pop * 0.06, deck.scale, fly));
      clip.mesh.renderOrder = 10 - clip.slot;

      const leaving = clip.shownSlot - (DECK_SIZE - 1);
      u.uOpacity.value = clamp(1 - leaving * 1.4, 0, 1);
      if (clip.slot >= DECK_SIZE && u.uOpacity.value <= 0.02) this.removeClip(clip);
    }
  }

  private removeClip(clip: Clip) {
    this.clips = this.clips.filter((c) => c !== clip);
    this.scene.remove(clip.mesh);
    clip.mesh.geometry.dispose();
    clip.mesh.material.dispose();
  }

  private updateCrop(ease: number) {
    const u = this.strip.material.uniforms;
    // No pointer (touch, keyboard): the window waits in the middle.
    this.targetS = this.length * (this.portrait ? 0.49 : 0.52);
    if (this.hovering) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObject(this.strip)[0];
      if (hit?.uv) this.targetS = hit.uv.x * this.length;
    }
    u.uPointerS.value += (this.targetS - u.uPointerS.value) * ease;

    // Keep the window inside one frame, never across two pictures.
    const x = u.uPointerS.value + u.uScroll.value;
    const center = (Math.floor(x / CELL_W) + 0.5) * CELL_W;
    const limit = CELL_W / 2 - CROP_W / 2 - 0.12;
    const wanted = center + clamp(x - center, -limit, limit);
    const current = u.uCropX.value as number;
    const jump = Math.abs(wanted - current) > CELL_W * 2;
    u.uCropX.value = jump ? wanted : current + (wanted - current) * ease;
  }

  private step(dt: number) {
    const u = this.strip.material.uniforms;
    this.time.value += dt;
    if (!this.scrubbing) {
      // Slows down under the pointer so a moment can be aimed at.
      const cruise = this.hovering ? BASE_SPEED * 0.3 : BASE_SPEED;
      this.velocity += (cruise - this.velocity) * (1 - Math.exp(-dt * 2.4));
      u.uScroll.value += this.velocity * dt;
    }
    for (const cut of this.cuts) {
      if (cut.y > 0 && cut.y < 1) cut.y = Math.min(1, cut.y + dt / 0.18);
    }
    const tx = this.hovering ? this.pointer.x : Math.sin(this.time.value * 0.25) * 0.35;
    const ty = this.hovering ? this.pointer.y : Math.cos(this.time.value * 0.2) * 0.2;
    const ease = 1 - Math.exp(-dt * 3.5);
    this.look.x += (tx - this.look.x) * ease;
    this.look.y += (ty - this.look.y) * ease;
    this.updateCrop(1 - Math.exp(-dt * 14));
    this.updateClips(dt);
  }

  /** In portrait the film sits in the upper half, above the headline. */
  private cameraY() {
    return this.portrait ? -0.75 : 0.2;
  }

  private render() {
    const y = this.cameraY();
    this.camera.position.set(this.look.x * 0.75, y + this.look.y * 0.4, this.cameraZ);
    this.camera.lookAt(this.look.x * 0.15, y, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private renderOnce() {
    for (const cut of this.cuts) if (cut.y > 0) cut.y = 1;
    this.render(); // Places the camera, which the raycast below needs.
    this.updateCrop(1);
    this.updateClips(0);
    this.render();
  }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.step(dt);
    this.render();
    this.frame = requestAnimationFrame(this.loop);
  };

  play() {
    if (this.running || this.options.reducedMotion) return;
    this.running = true;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.pause();
    this.options.onContextLost();
  };

  dispose() {
    this.pause();
    this.options.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    for (const clip of [...this.clips]) this.removeClip(clip);
    this.strip.geometry.dispose();
    this.strip.material.dispose();
    this.performers.value.dispose();
    this.renderer.dispose();
  }
}
