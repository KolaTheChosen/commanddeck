import { spawn, execFile, type ChildProcess } from 'child_process';
import fs from 'fs';
import type { LogLine, ServiceDef, ServiceState, StackDef, StackEvent } from './types';

interface RunningProc {
  proc: ChildProcess;
  pid: number;
  stackId: string;
  def: ServiceDef;
  startedAt: number;
}

const MAX_LOGS = 1800;
const MAX_EVENTS = 120;

function orderServices(services: ServiceDef[]): ServiceDef[] {
  const byId = new Map(services.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: ServiceDef[] = [];
  const visit = (s: ServiceDef) => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    for (const depId of s.dependsOn || []) {
      const dep = byId.get(depId);
      if (dep) visit(dep);
    }
    out.push(s);
  };
  services.forEach(visit);
  return out;
}

export class ServiceSupervisor {
  private procs = new Map<string, RunningProc>();
  private logs: LogLine[] = [];
  private events: StackEvent[] = [];
  private logQueue: LogLine[] = [];
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(
    private stacks: StackDef[],
    private onLogs: (batch: LogLine[]) => void,
    private onEvent: (event: StackEvent) => void,
    private onState: () => void,
  ) {
    this.flushTimer = setInterval(() => this.flushLogs(), 140);
  }

  getStacks(): StackDef[] { return this.stacks; }
  setStacks(stacks: StackDef[]) { this.stacks = stacks; }
  getLogs(): LogLine[] { return this.logs; }
  getEvents(): StackEvent[] { return this.events; }
  getServiceStates(): ServiceState[] {
    return Array.from(this.procs.values()).map((r) => ({
      id: r.def.id, stackId: r.stackId, status: 'running' as const,
      pid: r.pid, startedAt: r.startedAt, exitCode: null,
    }));
  }

  private emitEvent(stackId: string, serviceId: string, phase: StackEvent['phase'], message: string) {
    const e: StackEvent = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, stackId, serviceId, phase, message, ts: Date.now() };
    this.events.unshift(e);
    if (this.events.length > MAX_EVENTS) this.events.length = MAX_EVENTS;
    this.onEvent(e);
  }

  private pushLog(serviceId: string, stream: 'out' | 'err', text: string) {
    const clean = text.replace(/\r$/, '');
    if (!clean) return;
    for (const line of clean.split(/\n/)) {
      if (!line.trim()) continue;
      const entry: LogLine = { ts: Date.now(), serviceId, stream, text: line.slice(0, 2000) };
      this.logs.push(entry);
      this.logQueue.push(entry);
      if (this.logs.length > MAX_LOGS) this.logs.splice(0, this.logs.length - MAX_LOGS);
      if (this.logQueue.length > 400) this.flushLogs();
    }
  }

  private flushLogs() {
    if (!this.logQueue.length) return;
    const batch = this.logQueue.splice(0, this.logQueue.length);
    this.onLogs(batch);
  }

  private findService(serviceId: string): { stack: StackDef; def: ServiceDef } | null {
    for (const stack of this.stacks) {
      const def = stack.services.find((s) => s.id === serviceId);
      if (def) return { stack, def };
    }
    return null;
  }

  startService(serviceId: string): boolean {
    if (this.procs.has(serviceId)) return true;
    const found = this.findService(serviceId);
    if (!found) return false;
    const { stack, def } = found;
    if (def.cwd && !fs.existsSync(def.cwd)) {
      this.pushLog(serviceId, 'err', `[commanddeck] cwd does not exist: ${def.cwd}`);
      this.emitEvent(stack.id, serviceId, 'error', `Missing cwd: ${def.cwd}`);
      return false;
    }
    try {
      const proc = spawn(def.command, [], {
        cwd: def.cwd && fs.existsSync(def.cwd) ? def.cwd : undefined,
        shell: true,
        windowsHide: true,
        env: { ...process.env, FORCE_COLOR: '1', COMMANDDECK_SERVICE: def.id },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const pid = proc.pid || 0;
      this.procs.set(serviceId, { proc, pid, stackId: stack.id, def, startedAt: Date.now() });
      this.pushLog(serviceId, 'out', `[commanddeck] ▶ launched ${def.name} (PID ${pid})`);
      this.emitEvent(stack.id, serviceId, 'start', `${def.name} · PID ${pid}`);
      proc.stdout?.on('data', (d) => this.pushLog(serviceId, 'out', d.toString()));
      proc.stderr?.on('data', (d) => this.pushLog(serviceId, 'err', d.toString()));
      proc.on('exit', (code) => {
        this.procs.delete(serviceId);
        this.pushLog(serviceId, code === 0 ? 'out' : 'err', `[commanddeck] ■ ${def.name} exited (${code ?? 'signal'})`);
        this.emitEvent(stack.id, serviceId, code === 0 ? 'stop' : 'error', `${def.name} exited (${code ?? 'signal'})`);
        this.onState();
      });
      this.onState();
      return true;
    } catch (e) {
      this.pushLog(serviceId, 'err', `[commanddeck] launch failed: ${String(e)}`);
      this.emitEvent(stack.id, serviceId, 'error', `Launch failed: ${String(e)}`);
      return false;
    }
  }

  stopService(serviceId: string): Promise<void> {
    return new Promise((resolve) => {
      const run = this.procs.get(serviceId);
      if (!run) return resolve();
      const finish = () => {
        this.procs.delete(serviceId);
        this.emitEvent(run.stackId, serviceId, 'stop', `${run.def.name} stopped`);
        this.onState();
        resolve();
      };
      if (process.platform === 'win32') {
        execFile('taskkill', ['/PID', String(run.pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, finish);
      } else {
        try { process.kill(-run.pid, 'SIGTERM'); } catch { try { run.proc.kill('SIGTERM'); } catch { /* */ } }
        setTimeout(finish, 300);
      }
    });
  }

  async launchStack(stackId: string): Promise<void> {
    const stack = this.stacks.find((s) => s.id === stackId);
    if (!stack) return;
    stack.lastLaunched = Date.now();
    const ordered = orderServices(stack.services);
    for (const def of ordered) {
      this.startService(def.id);
      await new Promise((r) => setTimeout(r, 320));
    }
    this.emitEvent(stackId, 'stack', 'start', `${stack.name} cascade complete`);
  }

  async teardownStack(stackId: string): Promise<void> {
    const stack = this.stacks.find((s) => s.id === stackId);
    if (!stack) return;
    const ordered = orderServices(stack.services).reverse();
    for (const def of ordered) {
      await this.stopService(def.id);
      await new Promise((r) => setTimeout(r, 120));
    }
    this.emitEvent(stackId, 'stack', 'stop', `${stack.name} torn down`);
  }

  stopAll() {
    for (const id of Array.from(this.procs.keys())) void this.stopService(id);
  }

  dispose() {
    if (this.flushTimer) clearInterval(this.flushTimer);
  }
}

export function demoStacks(): StackDef[] {
  const hb = (id: string, name: string, label: string, dependsOn: string[] = []) => ({
    id, name, command: `node -e "let i=0;setInterval(()=>console.log('[${label}] heartbeat '+(++i)+' · uptime '+Math.round(process.uptime())+'s'),2200)"`,
    cwd: '', dependsOn, color: '#3DE2FF', isDemo: true,
  });
  return [{
    id: 'demo-pipeline',
    name: 'Demo Pipeline',
    description: 'Harmless heartbeat cascade — verify the orchestrator and log constellation before adding your own stacks.',
    accent: '#3DE2FF',
    services: [
      hb('demo-core', 'Core', 'CORE'),
      hb('demo-api', 'API', 'API', ['demo-core']),
      hb('demo-ui', 'UI', 'UI', ['demo-api']),
    ],
  }];
}
