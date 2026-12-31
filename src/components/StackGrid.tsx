import { motion } from 'framer-motion';
import { Play, Plus, Square, Trash2 } from 'lucide-react';
import { formatAgo } from '../lib/format';
import { deck, EMPTY_LOGS, EMPTY_SERVICES, EMPTY_STACKS, useDeck } from '../store/deckStore';
import type { StackDef } from '../types';

function StackTile({ stack }: { stack: StackDef }) {
  const services = useDeck((s) => s.data?.services ?? EMPTY_SERVICES);
  const logs = useDeck((s) => s.data?.logs ?? EMPTY_LOGS);
  const active = stack.services.filter((svc) => services.some((r) => r.id === svc.id)).length;
  const running = active > 0;
  const accent = stack.accent || '#3DE2FF';
  const recent = logs.filter((l) => stack.services.some((s) => s.id === l.serviceId)).slice(-2);

  return (
    <motion.div
      layout
      whileHover={{ y: -3 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="glass rounded-xl p-4 relative overflow-hidden flex flex-col gap-3"
      style={{ borderColor: running ? `${accent}55` : undefined }}
    >
      <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: running ? accent : 'rgba(140,180,220,0.12)' }} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: running ? '#A6FF6B' : '#4A5C74', boxShadow: running ? '0 0 10px #A6FF6B' : undefined }} />
            <h3 className="font-display text-[14px] font-semibold text-ink truncate">{stack.name}</h3>
          </div>
          <p className="text-[10.5px] text-muted mt-1 line-clamp-2">{stack.description || `${stack.services.length} orchestrated services`}</p>
        </div>
        <button onClick={() => void window.commanddeck?.deleteStack(stack.id)} className="text-muted/50 hover:text-critical p-1" title="Delete stack"><Trash2 size={12} /></button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {stack.services.map((svc) => {
          const isUp = services.some((r) => r.id === svc.id);
          return (
            <span key={svc.id} className="mono text-[9px] px-1.5 py-0.5 rounded border flex items-center gap-1"
              style={{ borderColor: isUp ? `${accent}55` : 'rgba(140,180,220,0.12)', color: isUp ? '#E6F1FF' : '#73849C', background: isUp ? `${accent}12` : 'transparent' }}>
              <i className="w-1 h-1 rounded-full" style={{ background: isUp ? '#A6FF6B' : '#4A5C74' }} />{svc.name}
            </span>
          );
        })}
      </div>

      <div className="glass-subtle rounded-md px-2.5 py-1.5 min-h-[38px] overflow-hidden">
        {recent.length ? recent.map((l, i) => (
          <div key={i} className={`mono text-[9px] truncate ${l.stream === 'err' ? 'text-critical' : 'text-muted'}`}>{l.text}</div>
        )) : <div className="label !text-[8px] opacity-45">NO RECENT OUTPUT</div>}
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="label !text-[8px]">{running ? `${active}/${stack.services.length} RUNNING` : `LAST ${formatAgo(stack.lastLaunched || 0).toUpperCase()}`}</span>
        <div className="flex items-center gap-1.5">
          {running && (
            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}
              onClick={() => void window.commanddeck?.teardownStack(stack.id)}
              className="h-7 px-2.5 rounded-md border border-critical/35 bg-critical/10 text-critical flex items-center gap-1.5 label !text-[8px]">
              <Square size={10} /> TEAR DOWN
            </motion.button>
          )}
          <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}
            onClick={() => { deck.set({ view: 'stacks', selectedStackId: stack.id }); if (!running) void window.commanddeck?.launchStack(stack.id); }}
            className="h-7 px-2.5 rounded-md border text-[9px] flex items-center gap-1.5 label"
            style={{ borderColor: `${accent}55`, background: `${accent}18`, color: accent }}>
            <Play size={10} /> {running ? 'INSPECT' : 'LAUNCH'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

export function StackGrid() {
  const stacks = useDeck((s) => s.data?.stacks ?? EMPTY_STACKS);
  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <span className="label !text-signal">STACK ORCHESTRATOR</span>
        <motion.button whileHover={{ scale: 1.04 }} onClick={() => deck.set({ createOpen: true })}
          className="h-7 px-2.5 rounded-md glass-subtle flex items-center gap-1.5 text-muted hover:text-signal label !text-[8px]">
          <Plus size={11} /> NEW STACK
        </motion.button>
      </div>
      <div className="grid grid-cols-2 gap-3 overflow-y-auto pr-1 pb-1 max-h-[330px]">
        {stacks.map((s) => <StackTile key={s.id} stack={s} />)}
      </div>
    </div>
  );
}
