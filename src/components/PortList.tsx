import { useMemo } from 'react';
import { Radio } from 'lucide-react';
import { deck, useDeck } from '../store/deckStore';

export function PortList() {
  const entries = useDeck((s) => s.data?.ports.entries);
  const conflicts = useDeck((s) => s.data?.ports.conflicts);
  const selected = useDeck((s) => s.selectedPort);
  const conflictPorts = useMemo(() => new Set((conflicts || []).map((c) => c.port)), [conflicts]);

  const top = useMemo(() => {
    const list = [...(entries || [])];
    // Prioritize system/registered ports and conflicts, then lower ephemeral
    return list.sort((a, b) => {
      const ca = conflictPorts.has(a.port) ? 0 : 1;
      const cb = conflictPorts.has(b.port) ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return a.port - b.port;
    }).slice(0, 22);
  }, [entries, conflictPorts]);

  return (
    <div className="glass rounded-xl p-4 flex flex-col min-h-0 flex-1">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2"><Radio size={12} className="text-signal" /><span className="label !text-signal">LISTENERS</span></div>
        <span className="label !text-[8px] opacity-60">{entries?.length || 0} TOTAL</span>
      </div>
      <div className="flex-1 overflow-y-auto pr-1">
        <div className="grid grid-cols-12 gap-2 px-2 pb-1 border-b border-hairline/60">
          <span className="label !text-[8px] col-span-2">PORT</span>
          <span className="label !text-[8px] col-span-4">PROCESS</span>
          <span className="label !text-[8px] col-span-3">ADDRESS</span>
          <span className="label !text-[8px] col-span-2">PID</span>
          <span className="col-span-1" />
        </div>
        {top.map((e, i) => {
          const isConflict = conflictPorts.has(e.port);
          const active = selected === e.port;
          return (
            <button key={`${e.port}-${e.pid}-${i}`}
              onClick={() => deck.set({ selectedPort: active ? null : e.port })}
              className={`w-full grid grid-cols-12 gap-2 items-center px-2 py-1.5 rounded text-left transition-colors ${active ? 'bg-signal/12 border border-signal/30' : 'border border-transparent hover:bg-white/[0.03]'}`}>
              <span className={`mono text-[10px] font-semibold col-span-2 flex items-center gap-1 ${isConflict ? 'text-critical' : e.external ? 'text-signal' : 'text-ink/80'}`}>
                <i className={`w-1 h-1 rounded-full ${isConflict ? 'bg-critical' : e.external ? 'bg-signal' : 'bg-muted'}`} />{e.port}
              </span>
              <span className="mono text-[10px] text-ink/85 col-span-4 truncate">{e.process}</span>
              <span className="mono text-[9.5px] text-muted col-span-3 truncate">{e.address}</span>
              <span className="mono text-[9.5px] text-muted col-span-2">{e.pid}</span>
              <span className="label !text-[7px] col-span-1 text-right">{e.protocol.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
