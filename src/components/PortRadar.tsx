import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { deck, useDeck } from '../store/deckStore';
import type { PortEntry } from '../types';

function polar(port: number, R: number) {
  const angle = (port / 65536) * Math.PI * 2 - Math.PI / 2;
  const band = port <= 1023 ? 0.38 : port <= 49151 ? 0.67 : 0.92;
  return { angle, r: R * band, x: Math.cos(angle) * R * band, y: Math.sin(angle) * R * band, band };
}

export function PortRadar() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const data = useDeck((s) => s.data);
  const reduced = useDeck((s) => s.reducedMotion);
  const selectedPort = useDeck((s) => s.selectedPort);
  const [hover, setHover] = useState<{ e: PortEntry; x: number; y: number } | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const render = (now: number) => {
      const rect = wrap.getBoundingClientRect();
      const w = rect.width, h = rect.height;
      const cx = w / 2, cy = h / 2;
      const R = Math.min(w, h) * 0.43;
      ctx.clearRect(0, 0, w, h);

      // Ambient radial glow
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, R * 1.25);
      glow.addColorStop(0, 'rgba(61,226,255,0.075)');
      glow.addColorStop(1, 'rgba(6,8,14,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Radar sweep wedge
      if (!reduced) {
        const sweep = (now * 0.00045) % (Math.PI * 2);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(sweep);
        const wedge = ctx.createLinearGradient(0, 0, R, 0);
        wedge.addColorStop(0, 'rgba(61,226,255,0.16)');
        wedge.addColorStop(1, 'rgba(61,226,255,0)');
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R, -0.32, 0);
        ctx.closePath();
        ctx.fillStyle = wedge;
        ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, 0);
        ctx.strokeStyle = 'rgba(61,226,255,0.4)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      }

      // Concentric rings + band labels
      [0.38, 0.67, 0.92, 1].forEach((f, i) => {
        ctx.beginPath();
        ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
        ctx.strokeStyle = i === 3 ? 'rgba(61,226,255,0.22)' : 'rgba(140,180,220,0.1)';
        ctx.setLineDash(i === 3 ? [] : [3, 7]);
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      ctx.setLineDash([]);
      // Crosshair axes + degree ticks
      ctx.strokeStyle = 'rgba(140,180,220,0.08)';
      ctx.beginPath();
      ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
      ctx.stroke();
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const len = i % 6 === 0 ? 7 : 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len));
        ctx.strokeStyle = 'rgba(61,226,255,0.18)';
        ctx.stroke();
      }
      ctx.font = '500 8px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = 'rgba(115,132,156,0.7)';
      ctx.textAlign = 'center';
      ctx.fillText('0–1023', cx, cy - R * 0.38 + 12);
      ctx.fillText('REGISTERED', cx, cy - R * 0.67 + 12);
      ctx.fillText('EPHEMERAL', cx, cy - R * 0.92 + 12);

      const d = dataRef.current;
      const ports = d?.ports.entries || [];
      const conflicts = d?.ports.conflicts || [];
      const conflictPorts = new Set(conflicts.map((c) => c.port));
      const sel = deck.state.selectedPort;

      // Beacons
      for (const e of ports) {
        const p = polar(e.port, R);
        const x = cx + p.x, y = cy + p.y;
        const isConflict = conflictPorts.has(e.port);
        const color = isConflict ? '#FF5C7A' : e.external ? '#3DE2FF' : '#7F93B0';
        const isSel = sel === e.port;
        const pulse = !reduced && (isConflict || isSel) ? 1 + Math.sin(now * 0.006) * 0.35 : 1;

        if (isConflict || isSel) {
          ctx.beginPath(); ctx.arc(x, y, 9 * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = color; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(x, y, (e.external || isConflict ? 3.4 : 2.3) * (isSel ? 1.35 : 1), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = e.external || isConflict ? 10 : 3;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Conflict arcs between colliding bindings
      for (const c of conflicts) {
        const p = polar(c.port, R);
        const x = cx + p.x, y = cy + p.y;
        ctx.beginPath();
        ctx.arc(x, y, 13 + (reduced ? 0 : (now % 1400) / 1400 * 16), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,92,122,0.65)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Center core
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,17,28,0.96)'; ctx.fill();
      ctx.strokeStyle = 'rgba(61,226,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fillStyle = '#3DE2FF'; ctx.fill();

      // Selected port callout
      if (sel != null) {
        const e = ports.find((x) => x.port === sel);
        if (e) {
          const p = polar(e.port, R);
          const x = cx + p.x, y = cy + p.y;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(reduced ? 0 : now * 0.001);
          ctx.strokeStyle = '#3DE2FF'; ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [reduced]);

  const onMove = (e: React.PointerEvent) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const cx = rect.width / 2, cy = rect.height / 2;
    const R = Math.min(rect.width, rect.height) * 0.43;
    const ports = data?.ports.entries || [];
    let best: PortEntry | null = null, bestD = 13;
    for (const p of ports) {
      const pos = polar(p.port, R);
      const dist = Math.hypot(cx + pos.x - sx, cy + pos.y - sy);
      if (dist < bestD) { bestD = dist; best = p; }
    }
    setHover(best ? { e: best, x: sx, y: sy } : null);
  };

  return (
    <div ref={wrapRef} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
      onClick={() => hover && deck.set({ selectedPort: hover.e.port })}
      className="relative w-full h-full cursor-crosshair">
      <canvas ref={canvasRef} className="block w-full h-full" />
      <AnimatePresence>
        {hover && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            style={{ left: Math.min(hover.x + 14, 260), top: Math.max(8, hover.y - 70) }}
            className="absolute z-20 glass rounded-lg px-3 py-2 w-[200px] pointer-events-none"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-[15px] font-bold text-signal">{hover.e.port}</span>
              <span className="label !text-[8px]">{hover.e.protocol.toUpperCase()}</span>
            </div>
            <div className="mono text-[10px] text-ink/90 mt-0.5 truncate">{hover.e.process} <span className="text-muted">· PID {hover.e.pid}</span></div>
            <div className="mono text-[9px] text-muted mt-0.5">{hover.e.address} · {hover.e.state}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
