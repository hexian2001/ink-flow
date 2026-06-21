import { useEffect, useRef } from "react";

export function InkBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = (canvas.width = canvas.offsetWidth);
    let h = (canvas.height = canvas.offsetHeight);
    const onResize = () => { w = canvas.width = canvas.offsetWidth; h = canvas.height = canvas.offsetHeight; };
    window.addEventListener("resize", onResize);
    interface P { x: number; y: number; r: number; vx: number; vy: number; life: number; maxLife: number; alpha: number; }
    const particles: P[] = [];
    const colors = ["rgba(201, 168, 106, ", "rgba(201, 168, 106, ", "rgba(229, 72, 77, ", "rgba(95, 224, 199, "];
    const spawn = () => {
      if (particles.length > 18) return;
      particles.push({ x: Math.random() * w, y: Math.random() * h, r: 2 + Math.random() * 4, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, life: 0, maxLife: 200 + Math.random() * 200, alpha: 0 });
    };
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      if (Math.random() < 0.04) spawn();
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life++; p.x += p.vx; p.y += p.vy; p.r += 0.08;
        const t = p.life / p.maxLife;
        p.alpha = t < 0.3 ? t / 0.3 : t > 0.7 ? (1 - t) / 0.3 : 1;
        if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
        const c = colors[i % colors.length];
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 8);
        g.addColorStop(0, c + p.alpha * 0.08 + ")");
        g.addColorStop(0.5, c + p.alpha * 0.03 + ")");
        g.addColorStop(1, c + "0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-ink-950 via-ink-900 to-ink-950" />
      <div className="ink-blob ink-blob-1" />
      <div className="ink-blob ink-blob-2" />
      <div className="ink-blob ink-blob-3" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ opacity: 0.6 }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(11,14,17,0.8) 100%)" }} />
      <style>{`.ink-blob{position:absolute;border-radius:50%;filter:blur(80px);opacity:0.15;animation:ink-float 20s ease-in-out infinite}.ink-blob-1{width:500px;height:500px;background:radial-gradient(circle,var(--gold-500),transparent 70%);top:-100px;left:-100px}.ink-blob-2{width:400px;height:400px;background:radial-gradient(circle,var(--cinnabar-500),transparent 70%);bottom:-50px;right:10%;animation-delay:-7s}.ink-blob-3{width:350px;height:350px;background:radial-gradient(circle,var(--blade-500),transparent 70%);top:40%;right:-80px;animation-delay:-14s}@keyframes ink-float{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(30px,-20px) scale(1.1)}66%{transform:translate(-20px,30px) scale(.95)}}`}</style>
    </div>
  );
}
