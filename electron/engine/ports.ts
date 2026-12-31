import { execFile } from 'child_process';
import { spawn } from 'child_process';
import type { PortConflict, PortEntry, PortSnapshot } from './types';

const PS_PORTS = `Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object @{n='p';e={$_.LocalPort}},@{n='a';e={$_.LocalAddress}},@{n='pid';e={$_.OwningProcess}},@{n='s';e={$_.State.ToString()}} | ConvertTo-Json -Compress -Depth 3; '|||'; Get-NetUDPEndpoint -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -gt 0 } | Select-Object @{n='p';e={$_.LocalPort}},@{n='a';e={$_.LocalAddress}},@{n='pid';e={$_.OwningProcess}},@{n='s';e={'Listen'}} | ConvertTo-Json -Compress -Depth 3; '|||'; Get-Process -ErrorAction SilentlyContinue | Select-Object @{n='pid';e={$_.Id}},@{n='n';e={$_.ProcessName}} | ConvertTo-Json -Compress -Depth 2`;

function asArray<T>(v: T | T[] | null | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function parseJsonSafe(s: string): unknown {
  try {
    const idx = Math.min(...[s.indexOf('['), s.indexOf('{')].filter((i) => i >= 0));
    if (!isFinite(idx)) return null;
    return JSON.parse(s.slice(idx));
  } catch { return null; }
}

function fromPs(): Promise<{ entries: PortEntry[] } | null> {
  return new Promise((resolve) => {
    const child = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_PORTS],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let done = false;
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* */ } finish(null); }, 9000);
    const finish = (v: { entries: PortEntry[] } | null) => {
      if (done) return; done = true; clearTimeout(timer); resolve(v);
    };
    child.stdout?.on('data', (d) => { if (out.length < 4_000_000) out += d.toString(); });
    child.on('error', () => finish(null));
    child.on('close', () => {
      const parts = out.split('|||');
      if (parts.length < 3) return finish(null);
      const tcp = asArray(parseJsonSafe(parts[0]) as any[]);
      const udp = asArray(parseJsonSafe(parts[1]) as any[]);
      const procs = asArray(parseJsonSafe(parts[2]) as any[]);
      const names = new Map<number, string>(procs.map((p: any) => [Number(p.pid), String(p.n || '')]));
      const entries: PortEntry[] = [];
      const add = (rows: any[], protocol: 'tcp' | 'udp') => {
        for (const r of rows) {
          const port = Number(r.p);
          if (!port || port > 65535) continue;
          const address = String(r.a || '0.0.0.0');
          const pid = Number(r.pid) || 0;
          entries.push({
            port, protocol, address, pid,
            process: names.get(pid) || `PID ${pid}`,
            state: String(r.s || 'Listen'),
            external: address !== '127.0.0.1' && address !== '::1' && address !== '0.0.0.0' && address !== '::',
          });
        }
      };
      add(tcp, 'tcp');
      add(udp, 'udp');
      finish({ entries });
    });
  });
}

function fromNetstat(): Promise<{ entries: PortEntry[] }> {
  return new Promise((resolve) => {
    execFile('netstat', ['-ano', '-p', 'TCP'], { windowsHide: true, timeout: 6000 }, (err, stdout) => {
      const entries: PortEntry[] = [];
      if (!err) {
        for (const line of stdout.split(/\r?\n/)) {
          const m = line.match(/^\s*TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
          if (m) {
            const address = m[1];
            entries.push({
              port: Number(m[2]), protocol: 'tcp', address, pid: Number(m[3]),
              process: `PID ${m[3]}`, state: 'LISTENING',
              external: address !== '127.0.0.1' && address !== '0.0.0.0' && address !== '[::1]',
            });
          }
        }
      }
      resolve({ entries });
    });
  });
}

function findConflicts(entries: PortEntry[]): PortConflict[] {
  const groups = new Map<string, PortEntry[]>();
  for (const e of entries) {
    const key = `${e.protocol}:${e.port}`;
    const list = groups.get(key) || [];
    list.push(e);
    groups.set(key, list);
  }
  const conflicts: PortConflict[] = [];
  for (const [key, list] of groups) {
    const pids = Array.from(new Set(list.map((x) => x.pid)));
    if (pids.length > 1) {
      const [protocol, port] = key.split(':');
      conflicts.push({
        port: Number(port), protocol, pids,
        processes: Array.from(new Set(list.map((x) => x.process))),
        addresses: Array.from(new Set(list.map((x) => x.address))),
      });
    }
  }
  return conflicts;
}

export async function scanPorts(): Promise<PortSnapshot> {
  const result = (await fromPs()) || (await fromNetstat());
  return {
    entries: result.entries.sort((a, b) => a.port - b.port),
    conflicts: findConflicts(result.entries),
    total: result.entries.length,
    timestamp: Date.now(),
  };
}
