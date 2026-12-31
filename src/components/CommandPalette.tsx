import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Command, FolderPlus, Layers, Play, Plus, RefreshCw, Search, Sparkles, Square } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { deck, useDeck, type ViewId } from '../store/deckStore';

interface Item { id: string; group: string; label: string; sub?: string; icon: LucideIcon; run: () => void }

export function CommandPalette() {
  const open = useDeck((s) => s.paletteOpen);
  const data = useDeck((s) => s.data);
  const reduced = useDeck((s) => s.reducedMotion);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setQ(''); setActive(0); setTimeout(() => inputRef.current?.focus(), 40); }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const views: Array<{ id: ViewId; label: string }> = [
      { id: 'mission', label: 'Mission Control' }, { id: 'stacks', label: 'Stack Orchestrator' },
      { id: 'logs', label: 'Log Constellation' }, { id: 'repos', label: 'Repos & Env Hygiene' },
    ];
    const base: Item[] = [
      ...views.map((v) => ({ id: `v-${v.id}`, group: 'VIEWS', label: `Go to ${v.label}`, icon: Command, run: () => deck.set({ view: v.id }) })),
      { id: 'a-create', group: 'ACTIONS', label: 'Compose new stack', icon: Plus, run: () => deck.set({ createOpen: true, view: 'stacks' }) },
      { id: 'a-root', group: 'ACTIONS', label: 'Add project root folder', icon: FolderPlus, run: () => { void window.commanddeck?.pickRoots(); } },
      { id: 'a-refresh', group: 'ACTIONS', label: 'Force refresh telemetry', icon: RefreshCw, run: () => { void window.commanddeck?.refresh(); } },
      { id: 'a-motion', group: 'ACTIONS', label: reduced ? 'Enable full motion graphics' : 'Enable reduced motion', icon: Sparkles, run: () => deck.set({ reducedMotion: !reduced }) },
    ];
    const stacks: Item[] = (data?.stacks || []).flatMap((s) => [
      { id: `s-launch-${s.id}`, group: 'STACKS', label: `Launch ${s.name}`, sub: `${s.services.length} services`, icon: Play, run: () => { void window.commanddeck?.launchStack(s.id); deck.set({ view: 'stacks', selectedStackId: s.id }); } },
      { id: `s-stop-${s.id}`, group: 'STACKS', label: `Tear down ${s.name}`, icon: Square, run: () => { void window.commanddeck?.teardownStack(s.id); } },
    ]);
    const services: Item[] = (data?.stacks || []).flatMap((s) => s.services.map((svc) => {
      const running = data?.services.some((r) => r.id === svc.id);
      return {
        id: `svc-${svc.id}`, group: 'SERVICES', label: `${running ? 'Stop' : 'Start'} ${svc.name}`,
        sub: svc.command, icon: Layers,
        run: () => { void (running ? window.commanddeck?.stopService(svc.id) : window.commanddeck?.startService(svc.id)); },
      };
    }));
    return [...stacks, ...services, ...base];
  }, [data, reduced]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => `${i.label} ${i.sub || ''} ${i.group}`.toLowerCase().includes(s)) : items;
  }, [items, q]);

  const execute = (item?: Item) => {
    if (!item) return;
    item.run();
    deck.set({ paletteOpen: false });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={() => deck.set({ paletteOpen: false })}
          className="absolute inset-0 z-50 bg-void/70 backdrop-blur-sm flex items-start justify-center pt-[13vh]">
          <motion.div initial={{ scale: 0.94, y: -12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-[560px] glass rounded-xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 h-12 border-b border-hairline">
              <Search size={15} className="text-signal" />
              <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') deck.set({ paletteOpen: false });
                  if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(filtered.length - 1, a + 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                  if (e.key === 'Enter') execute(filtered[active]);
                }}
                placeholder="Run a command, launch a stack, or control a service..."
                className="flex-1 bg-transparent outline-none text-[13px] text-ink placeholder:text-muted/60" />
              <span className="label !text-[8px] px-1.5 py-0.5 rounded border border-hairline">ESC</span>
            </div>
            <div className="max-h-[360px] overflow-y-auto p-1.5">
              {filtered.map((item, i) => (
                <button key={item.id} onMouseEnter={() => setActive(i)} onClick={() => execute(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-left ${i === active ? 'bg-signal/10 border border-signal/25' : 'border border-transparent'}`}>
                  <item.icon size={14} className={i === active ? 'text-signal' : 'text-muted'} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] text-ink truncate">{item.label}</div>
                    {item.sub && <div className="mono text-[9px] text-muted truncate">{item.sub}</div>}
                  </div>
                  <span className="label !text-[8px] opacity-50">{item.group}</span>
                </button>
              ))}
              {!filtered.length && <div className="py-8 text-center label">NO MATCHING COMMANDS</div>}
            </div>
            <div className="px-4 py-2 border-t border-hairline flex items-center justify-between">
              <span className="label !text-[8px]">↑↓ NAVIGATE · ↵ EXECUTE</span>
              <span className="label !text-[8px] text-signal">COMMANDDECK</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
