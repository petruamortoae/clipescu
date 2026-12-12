"use client";

import { useSyncExternalStore } from "react";

/** Section 25.4: three short sounds, off until the clipper turns them on. Made in the browser, no files. */
const KEY = "clipescu-sound";
type Sound = "points" | "unlock" | "level";
/** Frequency in Hz, start and length in seconds. */
const NOTES: Record<Sound, [number, number, number][]> = {
  points: [[880, 0, 0.07], [1318, 0.07, 0.12]],
  unlock: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.35]],
  level: [[392, 0, 0.14], [523, 0.13, 0.14], [659, 0.26, 0.14], [784, 0.39, 0.5], [1047, 0.39, 0.5]],
};

const MAX_WAIT_MS = 1000;

let context: AudioContext | undefined;
let on: boolean | undefined;
const listeners = new Set<() => void>();

function enabled() {
  try {
    on ??= localStorage.getItem(KEY) === "1";
  } catch {
    // Private browsing can refuse storage. The choice then holds until the page is closed.
    on ??= false;
  }
  return on;
}

export function setSound(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {}
  listeners.forEach((changed) => changed());
  if (next) playSound("points");
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  // Browsers keep audio locked until the page is pressed once.
  const unlock = () => { if (enabled()) void wake().catch(() => {}); };
  // These count as a press on a phone too, where pointerdown does not.
  const presses = ["touchend", "click", "keydown"];
  presses.forEach((press) => window.addEventListener(press, unlock, { capture: true, passive: true }));
  return () => {
    listeners.delete(changed);
    presses.forEach((press) => window.removeEventListener(press, unlock, { capture: true }));
  };
};

async function wake() {
  context ??= new AudioContext();
  if (context.state === "suspended") await context.resume();
  return context;
}

export const useSound = () => useSyncExternalStore(subscribe, enabled, () => false);

export function playSound(sound: Sound) {
  if (!enabled()) return;
  if (context?.state === "suspended" && !navigator.userActivation?.isActive) return;
  const asked = Date.now();
  void wake().then((audio) => {
    // It waited for the first press: too late, the reward is gone.
    if (Date.now() - asked > MAX_WAIT_MS) return;
    for (const [frequency, start, length] of NOTES[sound]) {
      const at = audio.currentTime + start;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.type = "triangle";
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  }).catch(() => {});
}
