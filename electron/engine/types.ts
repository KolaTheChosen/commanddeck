export interface PortEntry {
  port: number;
  protocol: 'tcp' | 'udp';
  address: string;
  pid: number;
  process: string;
  state: string;
  external: boolean;
}

export interface PortConflict {
  port: number;
  protocol: string;
  pids: number[];
  processes: string[];
  addresses: string[];
}

export interface PortSnapshot {
  entries: PortEntry[];
  conflicts: PortConflict[];
  total: number;
  timestamp: number;
}

export interface ServiceDef {
  id: string;
  name: string;
  command: string;
  cwd: string;
  dependsOn?: string[];
  color?: string;
  isDemo?: boolean;
}

export interface StackDef {
  id: string;
  name: string;
  description?: string;
  accent?: string;
  services: ServiceDef[];
  lastLaunched?: number;
}

export type ServiceStatus = 'stopped' | 'starting' | 'running' | 'error';

export interface ServiceState {
  id: string;
  stackId: string;
  status: ServiceStatus;
  pid: number | null;
  startedAt: number | null;
  exitCode: number | null;
}

export interface LogLine {
  ts: number;
  serviceId: string;
  stream: 'out' | 'err';
  text: string;
}

export interface StackEvent {
  id: string;
  stackId: string;
  serviceId: string;
  phase: 'start' | 'stop' | 'error';
  message: string;
  ts: number;
}

export interface SystemVitals {
  cpu: number;
  mem: number;
  memUsedGb: number;
  memTotalGb: number;
  netRx: number;
  netTx: number;
  diskRead: number;
  diskWrite: number;
  uptime: number;
  timestamp: number;
}

export interface WorktreeInfo {
  path: string;
  branch: string;
  head: string;
}

export interface RepoInfo {
  path: string;
  name: string;
  branch: string;
  dirty: boolean;
  ahead: number;
  behind: number;
  lastCommit: string;
  lastCommitTime: number;
  worktrees: WorktreeInfo[];
}

export interface EnvKey {
  key: string;
  preview: string;
  length: number;
  inExample: boolean;
  ageDays: number;
}

export interface EnvInfo {
  repoPath: string;
  repoName: string;
  hasEnv: boolean;
  hasExample: boolean;
  keys: EnvKey[];
  missingInEnv: string[];
  missingInExample: string[];
}

export interface DeckState {
  ports: PortSnapshot;
  vitals: SystemVitals;
  services: ServiceState[];
  stacks: StackDef[];
  repos: RepoInfo[];
  envs: EnvInfo[];
  logs: LogLine[];
  events: StackEvent[];
  roots: string[];
}
