"use client";

import { Pause, Play, Scissors } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FilmScene } from "./film-scene";

/** Movement under this many pixels is a click (cut), above it is a scrub. */
const DRAG_THRESHOLD = 6;

function cutMessage(total: number) {
  if (total === 1) return "Ai ochi. Mai taie unul.";
  if (total < 5) return `${total} clipuri tăiate`;
  const de = total % 100 >= 20 || total % 100 === 0 ? "de " : "";
  return `${total} ${de}clipuri. Ești angajat.`;
}

type Drag = { start: number; last: number; time: number; moved: boolean };

/**
 * Full-screen film scene with content on top. The content works without
 * WebGL, without JavaScript and with reduced motion.
 */
export function FilmStage({ children, className }: { children: ReactNode; className?: string }) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<FilmScene | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pausedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    let disposed = false;
    let scene: FilmScene | null = null;
    let visible = true;

    const sync = () => {
      if (visible && !document.hidden && !pausedRef.current) scene?.play();
      else scene?.pause();
    };
    const resizeObserver = new ResizeObserver(() => {
      scene?.resize(stage.clientWidth, stage.clientHeight);
    });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });

    // Three.js loads after the text is on screen, so it never delays the page.
    import("./film-scene")
      .then(async ({ FilmScene, loadPerformers }) => {
        const performers = await loadPerformers();
        if (disposed) return performers.dispose();
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scene = new FilmScene({
          canvas,
          performers,
          reducedMotion,
          onCut: setTotal,
          onContextLost: () => setReady(false),
        });
        sceneRef.current = scene;
        scene.resize(stage.clientWidth, stage.clientHeight);
        resizeObserver.observe(stage);
        visibilityObserver.observe(stage);
        document.addEventListener("visibilitychange", sync);
        setReduced(reducedMotion);
        setReady(true);
        sync();
      })
      .catch((error) => {
        // No WebGL: the static strip behind the canvas stays visible.
        console.warn("Film scene unavailable", error);
      });

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  function togglePause() {
    const next = !paused;
    pausedRef.current = next;
    setPaused(next);
    if (next) sceneRef.current?.pause();
    else sceneRef.current?.play();
  }

  function aim(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    sceneRef.current?.setPointer({
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: 1 - ((event.clientY - rect.top) / rect.height) * 2,
    });
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    aim(event);
    const { clientX, timeStamp } = event;
    dragRef.current = { start: clientX, last: clientX, time: timeStamp, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    aim(event);
    const drag = dragRef.current;
    if (!drag) return;
    if (!drag.moved) {
      if (Math.abs(event.clientX - drag.start) < DRAG_THRESHOLD) return;
      drag.moved = true;
      sceneRef.current?.startScrub();
    }
    const dx = (event.clientX - drag.last) / event.currentTarget.clientWidth;
    sceneRef.current?.scrub(dx, (event.timeStamp - drag.time) / 1000);
    drag.last = event.clientX;
    drag.time = event.timeStamp;
  }

  function onPointerEnd(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved) sceneRef.current?.endScrub();
    else if (drag && event.type === "pointerup") sceneRef.current?.cut();
    if (event.pointerType !== "mouse") sceneRef.current?.setPointer(null);
  }

  return (
    <section ref={stageRef} className={cn("relative isolate overflow-hidden", className)}>
      <div
        aria-hidden
        className={cn("film-fallback transition-opacity duration-700", ready && "opacity-0")}
      />
      <canvas
        ref={canvasRef}
        aria-hidden
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={() => !dragRef.current && sceneRef.current?.setPointer(null)}
        className={cn(
          "absolute inset-0 z-0 size-full cursor-crosshair touch-pan-y transition-opacity duration-700",
          ready ? "opacity-100" : "opacity-0",
        )}
      />
      <div aria-hidden className="film-vignette" />
      {children}
      {ready && (
        <div className="absolute inset-x-4 top-20 z-10 flex items-center gap-3 sm:inset-x-8 sm:top-24 [@media(max-height:30rem)]:justify-end">
          <Button variant="glass" size="sm" onClick={() => sceneRef.current?.cut()}>
            <Scissors aria-hidden />
            Taie un clip
          </Button>
          {!reduced && (
            <Button
              variant="glass"
              size="icon-sm"
              aria-label={paused ? "Pornește mișcarea" : "Oprește mișcarea"}
              onClick={togglePause}
            >
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
            </Button>
          )}
          <p aria-live="polite" className="text-sm">
            {total > 0 && cutMessage(total)}
          </p>
        </div>
      )}
    </section>
  );
}
