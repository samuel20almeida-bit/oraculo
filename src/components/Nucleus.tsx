"use client";
import { useEffect, useRef, useState } from "react";
import { Sphere } from "@/components/Sphere";
import type { NucleusScene } from "@/components/nucleus/scene";

/**
 * O Núcleo Laplace. Onde o aparelho permite, a esfera é renderizada em 3D
 * e responde ao arrasto, ao cursor e ao giroscópio; nos demais casos
 * (movimento reduzido, economia de dados, aparelho modesto, sem WebGL)
 * fica a esfera em imagem, que também serve de quadro inicial enquanto o
 * 3D carrega.
 */
function can3d(el: HTMLElement): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (el.closest("[data-reduce-motion='true']")) return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  if ((nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

interface Props {
  className?: string;
  /** Estágio da Sequência Laplace (1–6); sem ele, a esfera repousa. */
  stage?: number;
  /** Chamado ao tocar na esfera sem arrastar. */
  onTap?: () => void;
}

export function Nucleus({ className = "", stage, onTap }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<NucleusScene | null>(null);
  const [mode, setMode] = useState<"image" | "loading" | "3d">("image");
  const stageRef = useRef(stage);

  useEffect(() => {
    stageRef.current = stage;
    scene.current?.setStage(stage);
  }, [stage]);

  useEffect(() => {
    const el = wrap.current, cv = canvas.current;
    if (!el || !cv || !can3d(el)) return;
    let cancelled = false;
    let cleanup = () => {};
    void import("@/components/nucleus/scene").then(({ createNucleus }) => {
      if (cancelled) return;
      let s: NucleusScene;
      try {
        s = createNucleus(cv, {
          onFirstFrame: () => { if (!cancelled) setMode("3d"); },
          onSlow: () => { teardown(); setMode("image"); },
        });
      } catch {
        return; // sem contexto WebGL: fica a imagem
      }
      scene.current = s;
      s.setStage(stageRef.current);
      setMode("loading");

      let onScreen = true;
      const sync = () => s.setRunning(onScreen && !document.hidden);
      const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { rootMargin: "80px" });
      io.observe(el);
      const ro = new ResizeObserver(() => s.resize());
      ro.observe(el);
      document.addEventListener("visibilitychange", sync);

      // cursor (desktop) e giroscópio (onde o navegador entrega sem pedir permissão)
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        s.setTilt((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      };
      let base: { b: number; g: number } | null = null;
      const onTilt = (e: DeviceOrientationEvent) => {
        if (e.beta == null || e.gamma == null) return;
        base ??= { b: e.beta, g: e.gamma };
        s.setTilt((e.gamma - base.g) / 30, (e.beta - base.b) / 30);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("deviceorientation", onTilt, { passive: true });
      const onLost = (e: Event) => { e.preventDefault(); teardown(); setMode("image"); };
      cv.addEventListener("webglcontextlost", onLost);

      function teardown() {
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", sync);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("deviceorientation", onTilt);
        cv!.removeEventListener("webglcontextlost", onLost);
        s.dispose();
        scene.current = null;
      }
      cleanup = teardown;
      sync();
    }).catch(() => undefined);
    return () => { cancelled = true; cleanup(); };
  }, []);

  // Arrasto: gira a esfera. O gesto vertical continua rolando a página no celular.
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scene.current) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    scene.current.setDragging(true);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !scene.current) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    const size = wrap.current?.clientWidth ?? 320;
    scene.current.rotateBy((dx / size) * 3.2, (dy / size) * 2.2);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    scene.current?.setDragging(false);
    if (d && d.moved < 6) { scene.current?.pulse(); onTap?.(); }
  };

  return (
    <div ref={wrap} className={`nucleus relative aspect-square ${className}`} data-stage={stage} data-mode={mode} aria-hidden="true">
      <Sphere className="nucleus-image absolute inset-0" stage={stage} />
      <div className="nucleus-3d absolute inset-0"><canvas ref={canvas} className="h-full w-full" /></div>
      {mode === "3d" && (
        <div className="nucleus-hit" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      )}
    </div>
  );
}
