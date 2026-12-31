import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitBranch, Play, Plus, Square, Trash2, X } from 'lucide-react';
import { formatAgo } from '../lib/format';
import { deck, EMPTY_EVENTS, EMPTY_SERVICES, EMPTY_STACKS, useDeck } from '../store/deckStore';
import type { ServiceDef, StackDef } from '../types';

interface DraftService { name: string; command: string; cwd: string; dependsOn: string }
const emptyDraft = (): DraftService => ({ name: '', command: '', cwd: '', dependsOn: '' });

function CreateStackModal() {
  const open = useDeck((s) => s.createOpen);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rows, setRows] = useState<DraftService[]>([emptyDraft()]);

  const update = (i: number, patch: Partial<DraftService>) =>
    setRows((r) => r.map((x, idx) => idx === i ? { ...x, ...patch } : x));

  const submit = async () => {
    if (!name.trim()) return;
    const valid = rows.filter((r) => r.name.trim() && r.command.trim());
    if (!valid.length) return;
    const ids = valid.map((r, i) => `svc-${r.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i}`);
    const byName = new Map(valid.map((r, i) => [r.name.trim().toLowerCase(), ids[i]]));
    const services: ServiceDef[] = valid.map((r, i) => ({
      id: ids[i],
      name: r.name.trim(),
      command: r.command.trim(),
      cwd: r.cwd.trim(),
      dependsOn: r.dependsOn.split(',').map((s) => s.trim().toLowerCase()).map((n) => byName.get(n)).filter((x): x is string => !!x),
    }));
    const ok = await window.commanddeck?.createStack({ name: name.trim(), description: description.trim(), services });
    if (ok) {
      setName(''); setDescription(''); setRows([emptyDraft()]);
      deck.set({ createOpen: false });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={() => deck.set({ createOpen: false })}
          className="absolute inset-0 z-50 bg-void/75 backdrop-blur-sm flex items-center justify-center p-6">
          <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="glass rounded-xl w-[680px] max-h-[82vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
              <div><span className="label !text-signal">STACK COMPOSER</span><div className="font-display text-[16px] font-semibold text-ink mt-0.5">Define a launchable pipeline</div></div>
              <button onClick={() => deck.set({ createOpen: false })} className="text-muted hover:text-ink"><X size={15} /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="label">STACK NAME</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My Fullstack App"
                    className="mt-1 w-full bg-void/80 border border-hairline rounded-md px-3 py-2 text-[12px] text-ink outline-none focus:border-signal/60" />
                </label>
                <label className="block"><span className="label">DESCRIPTION</span>
                  <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this stack do?"
                    className="mt-1 w-full bg-void/80 border border-hairline rounded-md px-3 py-2 text-[12px] text-ink outline-none focus:border-signal/60" />
                </label>
              </div>
              <div className="flex items-center justify-between"><span className="label">SERVICES ({rows.length})</span>
                <button onClick={() => setRows((r) => [...r, emptyDraft()])} className="label !text-[9px] !text-signal flex items-center gap-1 hover:underline"><Plus size={11} /> ADD SERVICE</button>
              </div>
              <div className="space-y-2.5">
                {rows.map((row, i) => (
                  <div key={i} className="glass-subtle rounded-lg p-3 grid grid-cols-12 gap-2 items-center">
                    <input value={row.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="Name"
                      className="col-span-2 bg-void/70 border border-hairline rounded px-2 py-1.5 text-[11px] text-ink outline-none focus:border-signal/50" />
                    <input value={row.command} onChange={(e) => update(i, { command: e.target.value })} placeholder="Command (e.g. npm run dev)"
                      className="col-span-5 bg-void/70 border border-hairline rounded px-2 py-1.5 mono text-[10.5px] text-ink outline-none focus:border-signal/50" />
                    <input value={row.cwd} onChange={(e) => update(i, { cwd: e.target.value })} placeholder="Working dir (optional)"
                      className="col-span-3 bg-void/70 border border-hairline rounded px-2 py-1.5 mono text-[10px] text-ink outline-none focus:border-signal/50" />
                    <input value={row.dependsOn} onChange={(e) => update(i, { dependsOn: e.target.value })} placeholder="Depends on (names)"
                      className="col-span-2 bg-void/70 border border-hairline rounded px-2 py-1.5 mono text-[10px] text-ink outline-none focus:border-signal/50" />
                    {rows.length > 1 && <button onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))} className="col-span-12 flex justify-end text-muted hover:text-critical"><Trash2 size={12} /></button>}
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-hairline flex justify-end gap-2">
              <button onClick={() => deck.set({ createOpen: false })} className="h-8 px-3 rounded-md glass-subtle label text-muted hover:text-ink">CANCEL</button>
              <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => void submit()}
                className="h-8 px-4 rounded-md bg-signal/15 border border-signal/50 text-signal label hover:bg-signal/25">SAVE STACK</motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DagView({ stack }: { stack: StackDef }) {
  const services = useDeck((s) => s.data?.services ?? EMPTY_SERVICES);
  const events = useDeck((s) => s.data?.events ?? EMPTY_EVENTS);
  const reduced = useDeck((s) => s.reducedMotion);

  const layout = useMemo(() => {
    const byId = new Map(stack.services.map((s) => [s.id, s]));
    const depth = new Map<string, number>();
    const calc = (id: string, guard = 0): number => {
      if (depth.has(id) || guard > 12) return depth.get(id) || 0;
      const svc = byId.get(id);
      const d = svc?.dependsOn?.length ? Math.max(...svc.dependsOn.map((dep) => calc(dep, guard + 1) + 1)) : 0;
      depth.set(id, d);
      return d;
    };
    stack.services.forEach((s) => calc(s.id));
    const cols = new Map<number, string[]>();
    for (const s of stack.services) {
      const d = depth.get(s.id) || 0;
      cols.set(d, [...(cols.get(d) || []), s.id]);
    }
    const pos = new Map<string, { x: number; y: number }>();
    let maxRows = 1;
    for (const [d, ids] of cols) {
      maxRows = Math.max(maxRows, ids.length);
      ids.forEach((id, i) => pos.set(id, { x: d * 238 + 20, y: i * 112 + 24 }));
    }
    return { pos, depth, maxDepth: Math.max(0, ...cols.keys()), maxRows, byId };
  }, [stack]);

  const W = (layout.maxDepth + 1) * 238 + 240;
  const H = layout.maxRows * 112 + 60;
  const accent = stack.accent || '#3DE2FF';

  return (
    <div className="glass rounded-xl p-4 relative overflow-hidden">
      <div className="hud-corner hud-tl" /><div className="hud-corner hud-br" />
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2"><GitBranch size={13} className="text-signal" /><span className="label !text-signal">DEPENDENCY CASCADE</span></div>
        <span className="label !text-[8px] opacity-60">LAUNCH IGNITES IN TOPOLOGICAL ORDER</span>
      </div>
      <div className="overflow-auto" style={{ maxHeight: 340 }}>
        <div className="relative" style={{ width: W, height: H }}>
          <svg className="absolute inset-0" width={W} height={H}>
            {stack.services.flatMap((svc) => (svc.dependsOn || []).map((dep) => {
              const a = layout.pos.get(dep), b = layout.pos.get(svc.id);
              if (!a || !b) return null;
              const x1 = a.x + 196, y1 = a.y + 30;
              const x2 = b.x, y2 = b.y + 30;
              const mx = (x1 + x2) / 2;
              return (
                <g key={`${dep}-${svc.id}`}>
                  <path d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none" stroke={`${accent}55`} strokeWidth="1.5" />
                  {!reduced && <path d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="5 14"
                    className="cascade-flow" opacity="0.7" />}
                </g>
              );
            }))}
          </svg>
          {stack.services.map((svc) => {
            const p = layout.pos.get(svc.id) || { x: 0, y: 0 };
            const running = services.some((r) => r.id === svc.id);
            const ignited = events.some((e) => e.serviceId === svc.id && e.phase === 'start' && Date.now() - e.ts < 1600);
            return (
              <motion.div
                key={svc.id}
                animate={ignited && !reduced ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                transition={{ duration: 0.7 }}
                style={{ left: p.x, top: p.y, borderColor: running ? `${accent}66` : undefined }}
                className={`absolute w-[196px] h-[60px] rounded-lg glass-subtle px-3 py-2 flex flex-col justify-center ${ignited ? 'shadow-glow' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-display text-[12px] font-semibold text-ink truncate">
                    <i className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: running ? '#A6FF6B' : '#4A5C74', boxShadow: running ? '0 0 8px #A6FF6B' : undefined }} />
                    {svc.name}
                  </span>
                  <button onClick={() => running ? void window.commanddeck?.stopService(svc.id) : void window.commanddeck?.startService(svc.id)}
                    className={`label !text-[7px] px-1.5 py-0.5 rounded border ${running ? 'border-critical/40 text-critical' : 'border-signal/35 text-signal'}`}>
                    {running ? 'STOP' : 'START'}
                  </button>
                </div>
                <div className="mono text-[9px] text-muted truncate mt-1">{svc.command}</div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function StackOrchestrator() {
  const stacks = useDeck((s) => s.data?.stacks ?? EMPTY_STACKS);
  const selectedId = useDeck((s) => s.selectedStackId);
  const runningKey = useDeck((s) => s.data?.services.map((r) => r.id).join(',') || '');
  const runningIds = useMemo(() => new Set(runningKey ? runningKey.split(',') : []), [runningKey]);
  const stack = stacks.find((s) => s.id === selectedId) || stacks[0];

  return (
    <div className="h-full flex flex-col gap-4 min-h-0">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {stacks.map((s) => (
          <button key={s.id} onClick={() => deck.set({ selectedStackId: s.id })}
            className={`shrink-0 px-3 h-8 rounded-md label !text-[9px] border transition-colors ${stack?.id === s.id ? 'bg-signal/12 border-signal/50 text-signal' : 'glass-subtle text-muted hover:text-ink'}`}>
            {s.name}
          </button>
        ))}
        <button onClick={() => deck.set({ createOpen: true })} className="shrink-0 w-8 h-8 rounded-md glass-subtle flex items-center justify-center text-signal hover:bg-signal/15"><Plus size={13} /></button>
      </div>

      {stack && (
        <>
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="font-display text-[20px] font-bold text-ink">{stack.name}</h2>
              <p className="text-[11px] text-muted mt-0.5">{stack.description || `${stack.services.length} services`} · last launched {formatAgo(stack.lastLaunched || 0)}</p></div>
            <div className="flex items-center gap-2">
              <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                onClick={() => void window.commanddeck?.teardownStack(stack.id)}
                className="h-9 px-4 rounded-md border border-critical/40 bg-critical/10 text-critical label flex items-center gap-2 hover:bg-critical/20">
                <Square size={12} /> TEAR DOWN
              </motion.button>
              <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                onClick={() => void window.commanddeck?.launchStack(stack.id)}
                className="h-9 px-4 rounded-md border border-signal/50 bg-signal/15 text-signal label flex items-center gap-2 hover:bg-signal/25"
                style={{ boxShadow: '0 0 20px rgba(61,226,255,0.18)' }}>
                <Play size={12} /> LAUNCH CASCADE
              </motion.button>
            </div>
          </div>
          <DagView stack={stack} />
          <div className="flex-1 min-h-0 glass rounded-xl p-4 overflow-y-auto">
            <span className="label !text-signal">SERVICES</span>
            <div className="mt-2 divide-y divide-hairline/60">
              {stack.services.map((svc) => {
                const state = runningIds.has(svc.id);
                return (
                  <div key={svc.id} className="py-2.5 flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full" style={{ background: state ? '#A6FF6B' : '#4A5C74', boxShadow: state ? '0 0 8px #A6FF6B' : undefined }} />
                    <span className="font-display text-[12px] text-ink w-32 truncate">{svc.name}</span>
                    <span className="mono text-[10px] text-muted flex-1 truncate">{svc.command}</span>
                    <span className="mono text-[9px] text-muted w-24 truncate">{svc.cwd || 'cwd: default'}</span>
                    <button onClick={() => state ? void window.commanddeck?.stopService(svc.id) : void window.commanddeck?.startService(svc.id)}
                      className={`label !text-[8px] px-2 py-1 rounded border ${state ? 'border-critical/40 text-critical' : 'border-signal/35 text-signal'}`}>
                      {state ? 'STOP' : 'START'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      <CreateStackModal />
    </div>
  );
}
