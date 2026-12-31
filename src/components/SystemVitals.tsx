import { motion } from 'framer-motion';
import { formatRate } from '../lib/format';
import { useDeck } from '../store/deckStore';

function Gauge({ label, value, display, color }: { label: string; value: number; display: string; color: string }) {
  const R = 30, C = 2 * Math.PI * R;
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-3 glass-subtle rounded-lg px-3 py-2.5">
      <div className="relative w-[70px] h-[70px] shrink-0">
        <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
          <circle cx="36" cy="36" r={R} fill="none" stroke="rgba(140,180,220,0.1)" strokeWidth="4" />
          <motion.circle cx="36" cy="36" r={R} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
            strokeDasharray={C}
            animate={{ strokeDashoffset: C * (1 - clamped / 100) }}
            transition={{ type: 'spring', stiffness: 90, damping: 20 }}
            style={{ filter: `drop-shadow(0 0 5px ${color}66)` }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center mono text-[14px] font-bold text-ink tabular-nums">{Math.round(value)}<span className="text-[8px] text-muted ml-0.5">%</span></div>
      </div>
      <div className="min-w-0">
        <div className="label !text-[9px]">{label}</div>
        <div className="mono text-[11px] text-ink/90 mt-1 truncate">{display}</div>
      </div>
    </div>
  );
}

export function SystemVitals() {
  const data = useDeck((s) => s.data);
  const history = useDeck((s) => s.vitalsHistory);
  const v = data?.vitals;
  const W = 260, H = 40;
  const path = history.map((x, i) => `${i === 0 ? 'M' : 'L'} ${(i / Math.max(1, history.length - 1)) * W} ${H - (x / 100) * (H - 4)}`).join(' ');

  return (
    <div className="flex flex-col gap-2.5 h-full">
      <div className="flex items-center justify-between">
        <span className="label !text-signal">SYSTEM VITALS</span>
        <span className="label !text-[8px] opacity-60">LIVE · 2s</span>
      </div>
      <div className="grid grid-cols-1 gap-2">
        <Gauge label="CPU LOAD" value={v?.cpu || 0} display={`${v?.cpu || 0}% utilization`} color="#3DE2FF" />
        <Gauge label="MEMORY" value={v?.mem || 0} display={`${v?.memUsedGb || 0} / ${v?.memTotalGb || 0} GB`} color="#A6FF6B" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="glass-subtle rounded-lg px-2.5 py-2">
          <div className="label !text-[8px]">NETWORK I/O</div>
          <div className="mono text-[10px] text-nominal mt-1">↓ {formatRate(v?.netRx || 0)}</div>
          <div className="mono text-[10px] text-signal">↑ {formatRate(v?.netTx || 0)}</div>
        </div>
        <div className="glass-subtle rounded-lg px-2.5 py-2">
          <div className="label !text-[8px]">DISK I/O</div>
          <div className="mono text-[10px] text-warm mt-1">R {formatRate(v?.diskRead || 0)}</div>
          <div className="mono text-[10px] text-muted">W {formatRate(v?.diskWrite || 0)}</div>
        </div>
      </div>
      <div className="glass-subtle rounded-lg px-2.5 py-2 flex-1 flex flex-col justify-between min-h-[64px]">
        <div className="flex items-center justify-between">
          <span className="label !text-[8px]">COMPOSITE LOAD · 90s</span>
          <span className="mono text-[9px] text-signal">{Math.round((v?.cpu || 0) * 0.5 + (v?.mem || 0) * 0.5)}%</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-[36px]">
          <defs>
            <linearGradient id="loadGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3DE2FF" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3DE2FF" stopOpacity="0" />
            </linearGradient>
          </defs>
          {path && <path d={`${path} L ${W} ${H} L 0 ${H} Z`} fill="url(#loadGrad)" />}
          {path && <path d={path} fill="none" stroke="#3DE2FF" strokeWidth="1.6" />}
        </svg>
      </div>
    </div>
  );
}
