import type { GraphNode, GraphEdge } from "./types";
export interface ForceLayoutOptions { width: number; height: number; repulsion?: number; linkDistance?: number; linkStrength?: number; centerStrength?: number; damping?: number; maxSpeed?: number; }
const D: Required<ForceLayoutOptions> = { width: 800, height: 600, repulsion: 8000, linkDistance: 160, linkStrength: 0.08, centerStrength: 0.003, damping: 0.82, maxSpeed: 12 };
export class ForceLayout {
  private o: Required<ForceLayoutOptions>; private ns: GraphNode[] = []; private es: GraphEdge[] = []; private alpha = 1.0;
  private readonly aDecay = 0.008; private readonly aMin = 0.005;
  constructor(opts: ForceLayoutOptions) { this.o = { ...D, ...opts }; }
  setData(ns: GraphNode[], es: GraphEdge[]): void { this.ns = ns; this.es = es; const cx = this.o.width / 2, cy = this.o.height / 2, rad = Math.min(this.o.width, this.o.height) * 0.3; ns.forEach((n, i) => { if (n.x === 0 && n.y === 0) { const a = (i / Math.max(ns.length, 1)) * Math.PI * 2; n.x = cx + Math.cos(a) * rad + (Math.random() - 0.5) * 20; n.y = cy + Math.sin(a) * rad + (Math.random() - 0.5) * 20; } n.vx = 0; n.vy = 0; }); this.alpha = 1.0; }
  tick(): void { if (this.ns.length === 0) return; const { width, height, repulsion, linkDistance, linkStrength, centerStrength, damping, maxSpeed } = this.o; const cx = width / 2, cy = height / 2;
    for (let i = 0; i < this.ns.length; i++) { const a = this.ns[i]; if (a.fixed) continue; for (let j = i + 1; j < this.ns.length; j++) { const b = this.ns[j]; const dx = a.x - b.x, dy = a.y - b.y; let d2 = dx * dx + dy * dy; if (d2 < 1) d2 = 1; const d = Math.sqrt(d2), f = (repulsion * this.alpha) / d2, fx = (dx / d) * f, fy = (dy / d) * f; if (!a.fixed) { a.vx += fx; a.vy += fy; } if (!b.fixed) { b.vx -= fx; b.vy -= fy; } } }
    const nm = new Map(this.ns.map((n) => [n.id, n]));
    for (const e of this.es) { const a = nm.get(e.source), b = nm.get(e.target); if (!a || !b) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, diff = d - linkDistance, f = diff * linkStrength * this.alpha, fx = (dx / d) * f, fy = (dy / d) * f; if (!a.fixed) { a.vx += fx; a.vy += fy; } if (!b.fixed) { b.vx -= fx; b.vy -= fy; } }
    for (const n of this.ns) { if (n.fixed) continue; n.vx += (cx - n.x) * centerStrength * this.alpha; n.vy += (cy - n.y) * centerStrength * this.alpha; n.vx *= damping; n.vy *= damping; const s = Math.sqrt(n.vx * n.vx + n.vy * n.vy); if (s > maxSpeed) { n.vx = (n.vx / s) * maxSpeed; n.vy = (n.vy / s) * maxSpeed; } n.x += n.vx; n.y += n.vy; const m = 50; if (n.x < m) { n.x = m; n.vx *= -0.5; } if (n.x > width - m) { n.x = width - m; n.vx *= -0.5; } if (n.y < m) { n.y = m; n.vy *= -0.5; } if (n.y > height - m) { n.y = height - m; n.vy *= -0.5; } }
    this.alpha = Math.max(this.aMin, this.alpha - this.aDecay);
  }
  isStable(): boolean { return this.alpha <= this.aMin; }
  reheat(a = 0.5): void { this.alpha = Math.max(this.alpha, a); }
  setFixed(id: string, fx: boolean, x?: number, y?: number): void { const n = this.ns.find((nd) => nd.id === id); if (n) { n.fixed = fx; if (fx && x !== undefined && y !== undefined) { n.x = x; n.y = y; n.vx = 0; n.vy = 0; } } }
  getNodes(): GraphNode[] { return this.ns; }
}
