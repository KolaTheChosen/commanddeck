import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, Search, ScrollText } from 'lucide-react';
import { ansiToSpans, formatClock } from '../lib/format';
import { EMPTY_LOGS, EMPTY_SERVICES, EMPTY_STACKS, useDeck } from '../store/deckStore';

const LEVELS = ['ALL', 'OUT', 'ERR'] as const;

export function LogConstellation() {
  const logs = useDeck((s) => s.data?.logs ?? EMPTY_LOGS);
  const stacks = useDeck((s) => s.data?.stacks ?? EMPTY_STACKS);
  const services = useDeck((s) => s.data?.services ?? EMPTY_SERVICES);
  const [scope, setScope] = useState<string>('ALL');
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('ALL');
  const [query, setQuery] = useState('');
  const [follow, setFollow] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  const serviceName = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stacks) for (const svc of s.services) map.set(svc.id, svc.name);
    return map;
  }, [stacks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (scope !== 'ALL' && l.serviceId !== scope) return false;
      if (level === 'OUT' && l.stream === 'err') return false;
      if (level === 'ERR' && l.stream !== 'err') return false;
      if (q && !l.text.toLowerCase().includes(q)) return false;
      return true;
    }).slice(-360);
  }, [logs, scope, level, query]);

  useEffect(() => {
    if (follow) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [filtered.length, follow]);

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2"><ScrollText size={13} className="text-signal" /><span className="label !text-signal">LOG CONSTELLATION</span></div>
        <div className="h-5 w-[1px] bg-hairline" />
        <div className="flex items-center gap-1 overflow-x-auto">
          {['ALL', ...Array.from(new Set(logs.map((l) => l.serviceId)))].map((id) => (
            <button key={id} onClick={() => setScope(id)}
              className={`px-2 h-7 rounded label !text-[8px] shrink-0 border ${scope === id ? 'bg-signal/12 border-signal/45 text-signal' : 'border-transparent text-muted hover:text-ink'}`}>
              {id === 'ALL' ? 'ALL STREAMS' : (serviceName.get(id) || id)}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-1">
            {LEVELS.map((l) => <button key={l} onClick={() => setLevel(l)}
              className={`px-2 h-7 rounded label !text-[8px] ${level === l ? 'bg-signal/12 text-signal' : 'text-muted hover:text-ink'}`}>{l}</button>)}
          </div>
          <div className="flex items-center gap-1.5 glass-subtle rounded-md px-2 h-7">
            <Search size={11} className="text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter..."
              className="bg-transparent outline-none text-[10.5px] mono text-ink w-32 placeholder:text-muted/50" />
          </div>
          <button onClick={() => setFollow((f) => !f)}
            className={`h-7 px-2 rounded-md label !text-[8px] flex items-center gap-1 border ${follow ? 'border-nominal/40 text-nominal bg-nominal/10' : 'border-hairline text-muted'}`}>
            {follow ? <Pause size={10} /> : <Play size={10} />} FOLLOW
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 glass rounded-xl p-4 relative overflow-hidden flex flex-col">
        <div className="hud-corner hud-tl" /><div className="hud-corner hud-br" />
        <div className="flex-1 overflow-y-auto mono text-[11px] leading-[1.65] space-y-0.5">
          {filtered.map((l, i) => (
            <div key={`${l.ts}-${i}`} className="log-enter flex items-start gap-3 hover:bg-white/[0.025] rounded px-1">
              <span className="text-muted/60 shrink-0 tabular-nums">{formatClock(l.ts)}</span>
              <span className="shrink-0 w-20 truncate" style={{ color: l.stream === 'err' ? '#FF5C7A' : '#3DE2FF' }}>
                {serviceName.get(l.serviceId) || l.serviceId}
              </span>
              <span className={`flex-1 whitespace-pre-wrap break-all ${l.stream === 'err' ? 'text-critical/90' : 'text-ink/85'}`}>
                {ansiToSpans(l.text).map((sp, j) => <span key={j} style={{ color: sp.color, fontWeight: sp.bold ? 600 : undefined }}>{sp.text}</span>)}
              </span>
            </div>
          ))}
          {!filtered.length && (
            <div className="h-full flex flex-col items-center justify-center gap-2 opacity-45">
              <ScrollText size={24} className="text-muted" />
              <span className="label">NO LOG LINES · LAUNCH A STACK TO STREAM OUTPUT</span>
              <span className="label !text-[8px]">{services.length} SERVICES CURRENTLY RUNNING</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
