import { motion } from 'framer-motion';
import { Command, FolderGit2, Layers, Minus, Radio, ScrollText, Square, X } from 'lucide-react';
import { formatRate } from '../lib/format';
import { deck, useDeck, type ViewId } from '../store/deckStore';

const TABS: Array<{ id: ViewId; label: string; icon: typeof Radio }> = [
  { id: 'mission', label: 'MISSION CONTROL', icon: Radio },
  { id: 'stacks', label: 'STACKS', icon: Layers },
  { id: 'logs', label: 'LOGS', icon: ScrollText },
  { id: 'repos', label: 'REPOS & ENV', icon: FolderGit2 },
];

export function TopBar() {
  const data = useDeck((s) => s.data);
  const view = useDeck((s) => s.view);
  const running = data?.services.length || 0;
  const conflicts = data?.ports.conflicts.length || 0;

  return (
    <div className="drag-region absolute top-0 inset-x-0 h-[58px] z-40 flex items-center justify-between px-5"
      style={{ background: 'linear-gradient(180deg, rgba(6,8,14,0.97) 0%, rgba(6,8,14,0.75) 72%, transparent 100%)' }}>
      <div className="flex items-center gap-3">
        <div className="relative w-8 h-8 rounded-lg border border-signal/35 bg-signal/5 flex items-center justify-center">
          <Command size={15} className="text-signal" />
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-nominal pulse-dot" />
        </div>
        <h1 className="font-display text-[16px] font-bold tracking-[0.14em] text-ink">
          COMMAND<span className="text-signal glow-text">DECK</span>
        </h1>
        <div className="h-5 w-[1px] bg-hairline mx-1" />
        <div className="flex items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => deck.set({ view: t.id })}
              className={`no-drag relative px-2.5 h-8 rounded-md flex items-center gap-1.5 transition-colors ${view === t.id ? 'text-signal' : 'text-muted hover:text-ink'}`}
            >
              {view === t.id && (
                <motion.span layoutId="active-tab" className="absolute inset-0 rounded-md bg-signal/10 border border-signal/30"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <t.icon size={12} className="relative z-10" />
              <span className="label relative z-10 !text-[9px]">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="no-drag flex items-center gap-3">
        <div className="hidden xl:flex items-center gap-3">
          <span className="label !text-[9px]">CPU <b className="text-ink font-mono text-[11px] ml-1">{data?.vitals.cpu ?? 0}%</b></span>
          <span className="label !text-[9px]">RAM <b className="text-ink font-mono text-[11px] ml-1">{data?.vitals.mem ?? 0}%</b></span>
          <span className="label !text-[9px]">NET <b className="text-nominal font-mono text-[11px] ml-1">{formatRate((data?.vitals.netRx || 0) + (data?.vitals.netTx || 0))}</b></span>
          <div className="h-5 w-[1px] bg-hairline" />
          <span className="label !text-[9px]">PORTS <b className="text-ink font-mono text-[11px] ml-1">{data?.ports.total ?? 0}</b></span>
          <span className={`label !text-[9px] ${conflicts ? 'text-critical' : 'text-nominal'}`}>
            {conflicts ? `${conflicts} CONFLICT${conflicts > 1 ? 'S' : ''}` : 'NO CONFLICTS'}
          </span>
          <span className="label !text-[9px]">RUNNING <b className="text-signal font-mono text-[11px] ml-1">{running}</b></span>
        </div>
        <button
          onClick={() => deck.set({ paletteOpen: true })}
          className="glass-subtle h-8 px-2.5 rounded-md flex items-center gap-1.5 text-muted hover:text-ink"
          title="Command palette (Ctrl+K)"
        >
          <Command size={13} /><span className="label !text-[9px]">CTRL K</span>
        </button>
        <div className="h-5 w-[1px] bg-hairline mx-0.5" />
        <button onClick={() => window.commanddeck?.minimize()} className="w-7 h-7 rounded text-muted hover:text-ink hover:bg-white/5 flex items-center justify-center"><Minus size={13} /></button>
        <button onClick={() => window.commanddeck?.maximize()} className="w-7 h-7 rounded text-muted hover:text-ink hover:bg-white/5 flex items-center justify-center"><Square size={10} /></button>
        <button onClick={() => window.commanddeck?.close()} className="w-7 h-7 rounded text-muted hover:text-critical hover:bg-critical/10 flex items-center justify-center"><X size={13} /></button>
      </div>
    </div>
  );
}
