"use client";
import { useEffect, useRef, useState } from "react";
import { Sphere } from "@/components/Sphere";

/** A esfera se abre em camadas quando entra na tela e se fecha ao sair. */
export function LayeredSphere({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOpen(entry.isIntersecting), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={className}><Sphere stage={open ? 5 : 3} className="w-full" /></div>;
}
