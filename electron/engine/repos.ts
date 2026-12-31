import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import type { EnvInfo, EnvKey, RepoInfo, WorktreeInfo } from './types';

function git(cwd: string, args: string[], timeout = 6000): Promise<string> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, windowsHide: true, timeout, maxBuffer: 2_000_000 }, (err, stdout) => {
      resolve(err ? '' : stdout.trim());
    });
  });
}

export function defaultRoots(): string[] {
  const candidates = [
    path.join(os.homedir(), 'source', 'repos'),
    path.join(os.homedir(), 'repos'),
    path.join(os.homedir(), 'Projects'),
  ];
  return candidates.filter((p) => fs.existsSync(p));
}

function discoverGitDirs(roots: string[]): string[] {
  const found = new Set<string>();
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    if (fs.existsSync(path.join(root, '.git'))) found.add(root);
    try {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const p = path.join(root, entry.name);
        if (fs.existsSync(path.join(p, '.git'))) found.add(p);
      }
    } catch { /* ignore unreadable root */ }
  }
  return Array.from(found).sort();
}

export async function scanRepos(roots: string[]): Promise<RepoInfo[]> {
  const dirs = discoverGitDirs(roots);
  return Promise.all(dirs.map(async (dir) => {
    const [status, log, worktrees] = await Promise.all([
      git(dir, ['status', '--porcelain', '-b']),
      git(dir, ['log', '-1', '--format=%H|%s|%ct']),
      git(dir, ['worktree', 'list', '--porcelain']),
    ]);
    const lines = status.split(/\r?\n/);
    const header = lines[0] || '';
    const branchMatch = header.match(/^## ([^.]+)/);
    const aheadMatch = header.match(/ahead (\d+)/);
    const behindMatch = header.match(/behind (\d+)/);
    const dirty = status.split(/\r?\n/).slice(1).some((l) => l.trim().length > 0);

    const [hash, subject, ts] = log.split('|');
    const wts: WorktreeInfo[] = [];
    let curPath = '', curBranch = '';
    for (const line of worktrees.split(/\r?\n/)) {
      if (line.startsWith('worktree ')) curPath = line.slice(9);
      else if (line.startsWith('branch ')) { curBranch = line.slice(7).replace('refs/heads/', ''); }
      else if (line === '' && curPath) {
        wts.push({ path: curPath, branch: curBranch, head: '' });
        curPath = ''; curBranch = '';
      }
    }
    if (curPath) wts.push({ path: curPath, branch: curBranch, head: '' });

    return {
      path: dir,
      name: path.basename(dir),
      branch: branchMatch?.[1]?.replace(/^\(no branch\)/, 'detached') || 'unknown',
      dirty,
      ahead: aheadMatch ? Number(aheadMatch[1]) : 0,
      behind: behindMatch ? Number(behindMatch[1]) : 0,
      lastCommit: subject || 'No commits',
      lastCommitTime: Number(ts) * 1000 || 0,
      worktrees: wts,
    };
  }));
}

function parseEnvKeys(content: string): string[] {
  return content.split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => (l.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/) || [])[1])
    .filter(Boolean);
}

function parseEnvValues(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of content.split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (m) map.set(m[1], m[2].replace(/^["']|["']$/g, ''));
  }
  return map;
}

function mask(value: string): string {
  if (!value) return '•';
  if (value.length <= 4) return '••••';
  return `${value.slice(0, 2)}${'•'.repeat(Math.min(6, value.length - 3))}${value.slice(-1)}`;
}

export function readEnvInfo(repos: RepoInfo[]): EnvInfo[] {
  return repos.map((repo) => {
    const envPath = path.join(repo.path, '.env');
    const examplePath = path.join(repo.path, '.env.example');
    let hasEnv = fs.existsSync(envPath);
    if (!hasEnv) {
      const alt = path.join(repo.path, '.env.local');
      if (fs.existsSync(alt)) { hasEnv = true; }
    }
    const hasExample = fs.existsSync(examplePath);
    const envText = hasEnv ? safeRead(fs.existsSync(envPath) ? envPath : path.join(repo.path, '.env.local')) : '';
    const exampleText = hasExample ? safeRead(examplePath) : '';
    const values = parseEnvValues(envText);
    const exampleKeys = parseEnvKeys(exampleText);
    const ageDays = hasEnv && fs.existsSync(envPath)
      ? Math.floor((Date.now() - fs.statSync(envPath).mtimeMs) / 86_400_000)
      : 0;
    const keys: EnvKey[] = Array.from(values.entries()).map(([key, val]) => ({
      key, preview: mask(val), length: val.length, inExample: exampleKeys.includes(key), ageDays,
    }));
    const missingInExample = keys.filter((k) => !k.inExample).map((k) => k.key);
    const missingInEnv = exampleKeys.filter((k) => !values.has(k));
    return { repoPath: repo.path, repoName: repo.name, hasEnv, hasExample, keys, missingInEnv, missingInExample };
  });
}

function safeRead(p: string): string {
  try { return fs.readFileSync(p, 'utf8').slice(0, 100_000); } catch { return ''; }
}
