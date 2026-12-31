import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Radio } from 'lucide-react';
import { formatClock } from '../lib/format';
import { deck, EMPTY_EVENTS, useDeck } from '../store/deckStore';
import { PortList } from './PortList';
import { PortRadar } from './PortRadar';
import { StackGrid } from './StackGrid';
import { SystemVitals } from './SystemVitals';

function PortDetail() {
  const data = useDeck((s) => s.data);
  const selected = useDeck((s) => s.selectedPort);
  const entry = data?.ports.entries.find((e) => e.port === selected);
  const conflict = data?.ports.conflicts.find((c) => c.port === selected);

  return (
    <div className="glass-subtle rounded-lg px-3 py-2 min-h-[62px] flex items-center justify-between gap-3">
      {entry ? (
        <>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-[13px] font-bold text-signal">:{entry.port}</span>
              <span className="label !text-[8px]">{entry.protocol.toUpperCase()}</span>
              {conflict && <span className="label !text-[8px] text-critical flex items-center gap-1"><AlertTriangle size={10} /> CONFLICT</span>}
            </div>
            <div className="mono text-[10px] text-ink/85 truncate mt-0.5">{entry.process} · PID {entry.pid} · {entry.address}</div>
          </div>
          <button onClick={() => deck.set({ selectedPort: null })} className="label !text-[8px] text-muted hover:text-ink">CLEAR</button>
        </>
      ) : data?.ports.conflicts.length ? (
        <div className="flex items-center gap-2 text-critical overflow-hidden">
          <AlertTriangle size={13} className="shrink-0" />
          <span className="mono text-[10px] truncate">
            PORT CONFLICT: :{data.ports.conflicts[0].port} · {data.ports.conflicts[0].processes.join(' vs ')}
          </span>
          <button onClick={() => deck.set({ selectedPort: data.ports.conflicts[0].port })} className="label !text-[8px] ml-auto shrink-0 hover:underline">INSPECT</button>
        </div>
      ) : (
        <div className="flex items-center justify-between w-full">
          <span className="label !text-[9px]">SELECT A BEACON ON THE RADAR FOR DETAILS</span>
          <span className="label !text-[8px] text-nominal">{data?.ports.total || 0} LISTENERS</span>
        </div>
      )}
    </div>
  );
}

export function MissionControl() {
  const events = useDeck((s) => s.data?.events ?? EMPTY_EVENTS);

  return (
    <div className="h-full grid grid-cols-12 gap-4 min-h-0">
      {/* Port radar column */}
      <div className="col-span-5 flex flex-col gap-3 min-h-0 glass rounded-xl p-4 relative">
        <div className="hud-corner hud-tl" /><div className="hud-corner hud-br" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><Radio size={13} className="text-signal" /><span className="label !text-signal">PORT RADAR</span></div>
          <span className="label !text-[8px] opacity-60">0–65535 · LIVE</span>
        </div>
        <div className="flex-1 min-h-0"><PortRadar /></div>
        <PortDetail />
      </div>

      {/* Stacks + listeners column */}
      <div className="col-span-4 flex flex-col gap-3 min-h-0">
        <div className="shrink-0" style={{ maxHeight: '48%' }}><StackGrid /></div>
        <PortList />
      </div>

      {/* Vitals + events column */}
      <div className="col-span-3 flex flex-col gap-3 min-h-0">
        <div className="glass rounded-xl p-3 flex-1 min-h-0"><SystemVitals /></div>
        <div className="glass rounded-xl p-3 h-[150px] flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span className="label !text-signal">CASCADE EVENTS</span>
            <span className="label !text-[8px] opacity-60">{events.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1">
            <AnimatePresence initial={false}>
              {events.slice(0, 12).map((e) => (
                <motion.div key={e.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-2 mono text-[9px] py-1 border-b border-hairline/40">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${e.phase === 'error' ? 'bg-critical' : e.phase === 'start' ? 'bg-nominal' : 'bg-muted'}`} />
                  <span className="text-muted shrink-0">{formatClock(e.ts)}</span>
                  <span className="text-ink/80 truncate">{e.message}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {!events.length && <div className="label !text-[8px] opacity-45 py-4 text-center">LAUNCH A STACK TO SEE CASCADE</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
