import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Eye, EyeOff, FolderGit2, FolderPlus, GitBranch, Terminal, Trash2 } from 'lucide-react';
import { formatAgo } from '../lib/format';
import { deck, EMPTY_ENVS, EMPTY_REPOS, EMPTY_ROOTS, useDeck } from '../store/deckStore';
import type { EnvInfo, RepoInfo } from '../types';

function EnvPanel({ env }: { env: EnvInfo }) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const issues = env.missingInEnv.length + env.missingInExample.length;

  const toggleReveal = async (key: string) => {
    if (revealed[key]) {
      setRevealed((r) => { const next = { ...r }; delete next[key]; return next; });
    } else {
      const v = await window.commanddeck?.revealEnv(env.repoPath, key);
      if (v != null) setRevealed((r) => ({ ...r, [key]: v }));
    }
  };

  return (
    <div className="glass-subtle rounded-lg overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full ${issues ? 'bg-warm' : 'bg-nominal'}`} />
          <span className="font-display text-[12px] text-ink truncate">{env.repoName}</span>
          <span className="label !text-[8px]">{env.keys.length} KEYS</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {issues > 0 && <span className="label !text-[8px] text-warm flex items-center gap-1"><AlertTriangle size={10} /> {issues} DRIFT</span>}
          <span className="label !text-[8px] opacity-50">{open ? '−' : '+'}</span>
        </div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-hairline/60">
            <div className="p-3 space-y-2">
              {!env.hasEnv && <div className="label !text-[8px] text-warm">NO .env FILE FOUND</div>}
              {env.missingInEnv.length > 0 && (
                <div className="mono text-[9.5px] text-warm">MISSING IN .env: {env.missingInEnv.join(', ')}</div>
              )}
              {env.missingInExample.length > 0 && (
                <div className="mono text-[9.5px] text-warm">UNDECLARED IN .env.example: {env.missingInExample.join(', ')}</div>
              )}
              <div className="space-y-1 max-h-[220px] overflow-y-auto">
                {env.keys.map((k) => (
                  <div key={k.key} className="flex items-center gap-2 mono text-[9.5px] glass-subtle rounded px-2 py-1">
                    <span className="text-ink/90 w-36 truncate">{k.key}</span>
                    <span className="text-muted flex-1 truncate">{revealed[k.key] ?? k.preview}</span>
                    <span className="text-muted/60 text-[8px]">{k.length}ch · {k.ageDays}d</span>
                    <button onClick={() => void toggleReveal(k.key)} className="text-muted hover:text-signal" title={revealed[k.key] ? 'Hide' : 'Reveal'}>
                      {revealed[k.key] ? <EyeOff size={11} /> : <Eye size={11} />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RepoCard({ repo }: { repo: RepoInfo }) {
  return (
    <motion.div layout whileHover={{ y: -2 }} className="glass rounded-xl p-4 flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FolderGit2 size={14} className="text-signal shrink-0" />
            <h3 className="font-display text-[14px] font-semibold text-ink truncate">{repo.name}</h3>
            {repo.dirty && <span className="label !text-[8px] px-1.5 py-0.5 rounded bg-warm/10 text-warm border border-warm/30">DIRTY</span>}
          </div>
          <div className="mono text-[9px] text-muted truncate mt-1">{repo.path}</div>
        </div>
      </div>
      <div className="flex items-center gap-3 mono text-[9.5px]">
        <span className="flex items-center gap-1 text-signal"><GitBranch size={10} /> {repo.branch}</span>
        {repo.ahead > 0 && <span className="text-nominal">↑{repo.ahead}</span>}
        {repo.behind > 0 && <span className="text-warm">↓{repo.behind}</span>}
        <span className="text-muted ml-auto">{formatAgo(repo.lastCommitTime)}</span>
      </div>
      <div className="mono text-[9.5px] text-ink/75 truncate glass-subtle rounded px-2 py-1.5">{repo.lastCommit}</div>
      {repo.worktrees.length > 1 && (
        <div className="label !text-[8px] text-muted">{repo.worktrees.length} WORKTREES · {repo.worktrees.map((w) => w.branch).join(', ')}</div>
      )}
      <div className="flex items-center gap-1.5 pt-1">
        {[
          { label: 'FOLDER', fn: () => window.commanddeck?.openFolder(repo.path) },
          { label: 'TERMINAL', fn: () => window.commanddeck?.openTerminal(repo.path), icon: Terminal },
          { label: 'VS CODE', fn: () => window.commanddeck?.openCode(repo.path) },
        ].map((b) => (
          <button key={b.label} onClick={() => void b.fn()}
            className="h-7 px-2 rounded-md glass-subtle label !text-[8px] text-muted hover:text-signal hover:!border-signal/40 flex items-center gap-1">
            {b.icon && <b.icon size={10} />}{b.label}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

export function RepoHub() {
  const repos = useDeck((s) => s.data?.repos ?? EMPTY_REPOS);
  const envs = useDeck((s) => s.data?.envs ?? EMPTY_ENVS);
  const roots = useDeck((s) => s.data?.roots ?? EMPTY_ROOTS);

  return (
    <div className="h-full grid grid-cols-12 gap-4 min-h-0">
      <div className="col-span-8 flex flex-col gap-3 min-h-0">
        <div className="flex items-center justify-between">
          <span className="label !text-signal">WORKTREE & REPO HUB ({repos.length})</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {roots.map((r) => (
              <span key={r} className="mono text-[9px] px-2 py-1 rounded glass-subtle flex items-center gap-1.5 text-muted">
                {r.split(/[\\/]/).slice(-2).join('/')}
                <button onClick={() => void window.commanddeck?.removeRoot(r)} className="hover:text-critical"><Trash2 size={9} /></button>
              </span>
            ))}
            <button onClick={() => void window.commanddeck?.pickRoots()}
              className="h-7 px-2 rounded-md glass-subtle label !text-[8px] text-signal hover:bg-signal/10 flex items-center gap-1">
              <FolderPlus size={11} /> ADD ROOT
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-3 content-start pr-1 pb-2">
          {repos.map((r) => <RepoCard key={r.path} repo={r} />)}
          {!repos.length && (
            <div className="col-span-2 glass rounded-xl h-48 flex flex-col items-center justify-center gap-2 opacity-60">
              <FolderGit2 size={24} className="text-muted" />
              <span className="label">NO GIT REPOSITORIES IN CONFIGURED ROOTS</span>
              <button onClick={() => void window.commanddeck?.pickRoots()} className="label !text-[9px] !text-signal hover:underline">ADD A PROJECT FOLDER</button>
            </div>
          )}
        </div>
      </div>
      <div className="col-span-4 flex flex-col gap-3 min-h-0">
        <div className="flex items-center justify-between"><span className="label !text-signal">ENV & SECRETS HYGIENE</span>
          <span className="label !text-[8px] opacity-60">MASKED</span></div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 pb-2">
          {envs.map((e) => <EnvPanel key={e.repoPath} env={e} />)}
          {!envs.length && <div className="label !text-[9px] opacity-45 py-8 text-center">ADD A ROOT TO INSPECT .env FILES</div>}
        </div>
      </div>
    </div>
  );
}
