"use client";

import { useRef, useEffect } from "react";

const WAVE_LOGOS = [
  { name: "Next.js", src: "/icons/nextdotjs.svg" },
  { name: "TypeScript", src: "/icons/typescript.svg" },
  { name: "PostgreSQL", src: "/icons/postgresql.svg" },
  { name: "Google Gemini", src: "/icons/googlegemini.svg" },
  { name: "React", src: "/icons/react.svg" },
  { name: "Tailwind CSS", src: "/icons/tailwindcss.svg" },
  { name: "Drizzle ORM", src: "/icons/drizzle.svg" },
  { name: "Framer Motion", src: "/icons/framer.svg" },
  { name: "Docker", src: "/icons/docker.svg" },
];

export function WaveStrip() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubblesRef = useRef<HTMLDivElement>(null);
  const scrollYRef = useRef(0);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bubbles = bubblesRef.current;
    if (!canvas || !bubbles) return;
    const ctx = canvas.getContext("2d")!;

    const H = 260;
    let W = window.innerWidth;
    let dpr = window.devicePixelRatio || 1;

    const setSize = () => {
      W = window.innerWidth;
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.scale(dpr, dpr);
    };
    setSize();

    const onScroll = () => {
      scrollYRef.current = window.scrollY;
    };
    const onResize = () => {
      setSize();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    const waveY = (x: number, phase: number) =>
      H / 2 + Math.sin(x * 0.007 + phase) * 48 + Math.sin(x * 0.013 + phase * 1.3) * 20;

    const els = Array.from(bubbles.children) as HTMLElement[];
    const N = WAVE_LOGOS.length;

    let t = 0;
    const tick = () => {
      t += 0.0006 + scrollYRef.current * 0.000002;
      const dark = document.documentElement.classList.contains("dark");

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      ctx.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const y = waveY(x, t);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? "rgba(100,150,255,0.18)" : "rgba(37,99,235,0.11)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      els.forEach((el, i) => {
        const x = (W / N) * i + W / N / 2;
        const y = waveY(x, t);
        el.style.left = x + "px";
        el.style.top = y + "px";
      });

      animRef.current = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="relative z-10 border-t border-gray-100 dark:border-white/[0.05]">
      <div className="max-w-6xl mx-auto px-6 pt-12 pb-2 text-center">
        <p className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400 mb-1">
          HackBoiler Foundation × Offline Ollama
        </p>
        <h2 className="text-2xl font-black text-gray-900 dark:text-white">
          Engineered in 8 Hours to Scale Nationwide
        </h2>
      </div>

      <div className="relative" style={{ height: 260 }}>
        <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

        <div ref={bubblesRef} className="absolute inset-0 pointer-events-none">
          {WAVE_LOGOS.map((logo, i) => (
            <div
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ top: 0, left: 0 }}
            >
              <div
                className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center mb-1 md:mb-2
                bg-white dark:bg-[#111121]
                border border-gray-200 dark:border-white/[0.10]
                shadow-lg dark:shadow-black/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logo.src}
                  alt={logo.name}
                  className="w-6 h-6 md:w-9 md:h-9 object-contain"
                  style={{ imageRendering: "crisp-edges" }}
                />
              </div>
              <span className="hidden md:block text-[11px] font-medium tracking-wide text-gray-400 dark:text-zinc-600 whitespace-nowrap">
                {logo.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
