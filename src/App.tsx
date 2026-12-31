import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BackgroundField } from './components/BackgroundField';
import { BootSequence } from './components/BootSequence';
import { CommandPalette } from './components/CommandPalette';
import { HudFrame } from './components/HudFrame';
import { LogConstellation } from './components/LogConstellation';
import { MissionControl } from './components/MissionControl';
import { RepoHub } from './components/RepoHub';
import { StackOrchestrator } from './components/StackOrchestrator';
import { TopBar } from './components/TopBar';
import { deck, useDeck } from './store/deckStore';

export default function App() {
  const view = useDeck((s) => s.view);
  const reduced = useDeck((s) => s.reducedMotion);

  useEffect(() => {
    const api = window.commanddeck;
    if (api) {
      void api.getState().then((s) => deck.pushState(s));
      const offState = api.onState((s) => deck.pushState(s));
      const offLogs = api.onLogs((b) => deck.pushLogs(b));
      const offEvent = api.onEvent((e) => deck.pushEvent(e));
      return () => { offState(); offLogs(); offEvent(); };
    }
    // Browser preview fallback with synthetic demo telemetry
    const demo = {
      vitals: { cpu: 24, mem: 46, memUsedGb: 7.4, memTotalGb: 16, netRx: 24000, netTx: 4100, diskRead: 1200, diskWrite: 800, uptime: 3600, timestamp: Date.now() },
      ports: {
        entries: [
          { port: 3000, protocol: 'tcp' as const, address: '127.0.0.1', pid: 4210, process: 'node', state: 'LISTEN', external: false },
          { port: 5173, protocol: 'tcp' as const, address: '0.0.0.0', pid: 4822, process: 'node', state: 'LISTEN', external: true },
          { port: 5432, protocol: 'tcp' as const, address: '127.0.0.1', pid: 1204, process: 'postgres', state: 'LISTEN', external: false },
          { port: 8080, protocol: 'tcp' as const, address: '0.0.0.0', pid: 3390, process: 'python', state: 'LISTEN', external: true },
        ],
        conflicts: [], total: 4, timestamp: Date.now(),
      },
      services: [], logs: [], events: [], repos: [], envs: [], roots: [],
      stacks: [{
        id: 'demo', name: 'Demo Pipeline', description: 'Template stack', accent: '#3DE2FF',
        services: [
          { id: 'd1', name: 'Core', command: 'node heartbeat.js', cwd: '' },
          { id: 'd2', name: 'API', command: 'node api.js', cwd: '', dependsOn: ['d1'] },
          { id: 'd3', name: 'UI', command: 'npm run dev', cwd: '', dependsOn: ['d2'] },
        ],
      }],
    };
    deck.pushState(demo as any);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (media?.matches) deck.set({ reducedMotion: true });
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); deck.set({ paletteOpen: !deck.state.paletteOpen });
      } else if (e.key === 'Escape') {
        if (deck.state.createOpen) deck.set({ createOpen: false });
        else if (deck.state.paletteOpen) deck.set({ paletteOpen: false });
      } else if (!e.ctrlKey && !e.metaKey && !(e.target instanceof HTMLInputElement)) {
        const k = e.key.toLowerCase();
        if (k === '1') deck.set({ view: 'mission' });
        if (k === '2') deck.set({ view: 'stacks' });
        if (k === '3') deck.set({ view: 'logs' });
        if (k === '4') deck.set({ view: 'repos' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative w-full h-full bg-void text-ink overflow-hidden">
      <BackgroundField />
      <div className="absolute inset-0 pt-[68px] pb-4 px-4 min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.995 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="w-full h-full min-h-0"
          >
            {view === 'mission' && <MissionControl />}
            {view === 'stacks' && <StackOrchestrator />}
            {view === 'logs' && <LogConstellation />}
            {view === 'repos' && <RepoHub />}
          </motion.div>
        </AnimatePresence>
      </div>
      <TopBar />
      <CommandPalette />
      <HudFrame />
      <BootSequence />
    </div>
  );
}
