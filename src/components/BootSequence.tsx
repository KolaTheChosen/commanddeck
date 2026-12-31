import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Command } from 'lucide-react';

const PHASES = ['MOUNTING PORT RADAR', 'LINKING STACK TOPOLOGY', 'SYNCING DESK TELEMETRY'];

export function BootSequence() {
  const [phase, setPhase] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setPhase(1), 520);
    const b = setTimeout(() => setPhase(2), 1080);
    const c = setTimeout(() => setDone(true), 1760);
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); };
  }, []);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          exit={{ opacity: 0, filter: 'blur(8px)' }} transition={{ duration: 0.45 }}
          onClick={() => setDone(true)}
          className="absolute inset-0 z-[60] bg-void flex flex-col items-center justify-center cursor-pointer"
        >
          <div className="relative w-44 h-44 flex items-center justify-center">
            {[0, 1, 2].map((i) => (
              <motion.div key={i}
                initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: [0, 0.5, 0.1] }}
                transition={{ duration: 1.2, delay: i * 0.16, ease: 'easeOut' }}
                className="absolute rounded-xl border border-signal/40"
                style={{ width: 70 + i * 48, height: 70 + i * 48, transform: `rotate(${i * 15}deg)` }}
              />
            ))}
            <motion.div
              initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 180, damping: 14 }}
              className="w-14 h-14 rounded-xl border border-signal/60 bg-signal/10 flex items-center justify-center"
              style={{ boxShadow: '0 0 40px rgba(61,226,255,0.28)' }}
            >
              <Command size={24} className="text-signal" />
            </motion.div>
          </div>
          <motion.h1
            initial={{ opacity: 0, y: 12, letterSpacing: '0.35em' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '0.14em' }}
            transition={{ duration: 0.9 }}
            className="font-display text-[26px] font-bold text-ink mt-8"
          >
            COMMAND<span className="text-signal glow-text">DECK</span>
          </motion.h1>
          <div className="label mt-2 text-signal/80">DEV DESK COMMAND CENTER</div>
          <div className="w-[240px] h-[2px] bg-white/5 rounded-full overflow-hidden mt-8">
            <motion.div className="h-full bg-gradient-to-r from-signal to-nominal"
              initial={{ width: '0%' }} animate={{ width: '100%' }}
              transition={{ duration: 1.65, ease: 'easeInOut' }}
              style={{ boxShadow: '0 0 12px #3DE2FF' }} />
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={phase} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
              className="label mt-3 !text-[9px]">{PHASES[phase]} <span className="text-signal">···</span></motion.div>
          </AnimatePresence>
          <div className="label !text-[8px] opacity-30 absolute bottom-6">CLICK TO SKIP</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
