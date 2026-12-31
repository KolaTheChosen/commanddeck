import { app, BrowserWindow, dialog, ipcMain, screen, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { scanPorts } from './engine/ports';
import { readVitals } from './engine/telemetry';
import { defaultRoots, readEnvInfo, scanRepos } from './engine/repos';
import { ServiceSupervisor, demoStacks } from './engine/supervisor';
import type { DeckState, LogLine, PortSnapshot, RepoInfo, StackDef, StackEvent, SystemVitals } from './engine/types';

const DEV_URL = 'http://localhost:5179';
let win: BrowserWindow | null = null;
let supervisor: ServiceSupervisor | null = null;
let configPath = '';
let roots: string[] = [];
let stacks: StackDef[] = [];
let ports: PortSnapshot = { entries: [], conflicts: [], total: 0, timestamp: Date.now() };
let vitals: SystemVitals = {
  cpu: 0, mem: 0, memUsedGb: 0, memTotalGb: 0,
  netRx: 0, netTx: 0, diskRead: 0, diskWrite: 0,
  uptime: 0, timestamp: Date.now(),
};
let repos: RepoInfo[] = [];
let envs: ReturnType<typeof readEnvInfo> = [];

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      roots = Array.isArray(cfg.roots) ? cfg.roots : defaultRoots();
      stacks = Array.isArray(cfg.stacks) && cfg.stacks.length ? cfg.stacks : demoStacks();
      return;
    }
  } catch { /* ignore */ }
  roots = defaultRoots();
  stacks = demoStacks();
  saveConfig();
}

function saveConfig() {
  try {
    fs.writeFileSync(configPath, JSON.stringify({ roots, stacks }, null, 2), 'utf8');
  } catch { /* ignore */ }
}

function getState(): DeckState {
  return {
    ports, vitals,
    services: supervisor?.getServiceStates() || [],
    stacks: supervisor?.getStacks() || stacks,
    repos, envs,
    logs: supervisor?.getLogs().slice(-500) || [],
    events: supervisor?.getEvents() || [],
    roots,
  };
}

function pushState() {
  win?.webContents.send('deck:state', getState());
}

function createWindow() {
  const work = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.max(1080, Math.min(1520, work.width - 32));
  const height = Math.max(720, Math.min(940, work.height - 32));
  win = new BrowserWindow({
    width, height,
    x: Math.round((work.width - width) / 2),
    y: Math.round((work.height - height) / 2),
    minWidth: 1080, minHeight: 720,
    frame: false,
    backgroundColor: '#06080E',
    show: false,
    title: 'COMMANDDECK',
    icon: path.join(__dirname, '../../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.once('ready-to-show', () => win?.show());
  win.on('closed', () => { win = null; });
  win.webContents.on('console-message', (_e, level, message, line, sourceId) => {
    if (level >= 2) console.error(`[renderer] ${message} (${sourceId}:${line})`);
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    console.error('[renderer] process gone:', details.reason);
  });

  if (process.env.COMMANDDECK_DEV === '1') {
    void win.loadURL(DEV_URL);
    win.webContents.on('did-fail-load', () => {
      if (win && !win.isDestroyed()) void win.loadFile(path.join(__dirname, '../../dist/index.html'));
    });
  } else {
    void win.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

function registerIpc() {
  ipcMain.handle('deck:getState', () => getState());
  ipcMain.handle('deck:refresh', async () => {
    await refreshAll();
    return getState();
  });

  ipcMain.handle('stack:launch', async (_e, id: unknown) => {
    if (typeof id === 'string') await supervisor?.launchStack(id);
  });
  ipcMain.handle('stack:teardown', async (_e, id: unknown) => {
    if (typeof id === 'string') await supervisor?.teardownStack(id);
  });
  ipcMain.handle('service:start', (_e, id: unknown) => {
    if (typeof id === 'string') supervisor?.startService(id);
  });
  ipcMain.handle('service:stop', async (_e, id: unknown) => {
    if (typeof id === 'string') await supervisor?.stopService(id);
  });

  ipcMain.handle('stack:create', (_e, stack: unknown) => {
    if (!stack || typeof stack !== 'object') return false;
    const s = stack as StackDef;
    if (!s.name || !Array.isArray(s.services) || !s.services.length) return false;
    const def: StackDef = {
      id: `stack-${Date.now().toString(36)}`,
      name: String(s.name).slice(0, 48),
      description: s.description ? String(s.description).slice(0, 160) : '',
      accent: s.accent || '#3DE2FF',
      services: s.services.map((sv, i) => ({
        id: `svc-${Date.now().toString(36)}-${i}`,
        name: String(sv.name || `Service ${i + 1}`).slice(0, 40),
        command: String(sv.command || '').slice(0, 500),
        cwd: String(sv.cwd || '').slice(0, 400),
        dependsOn: Array.isArray(sv.dependsOn) ? sv.dependsOn.map(String) : [],
        color: sv.color || '#3DE2FF',
      })).filter((sv) => sv.command.trim()),
    };
    if (!def.services.length) return false;
    stacks = [...stacks, def];
    supervisor?.setStacks(stacks);
    saveConfig();
    pushState();
    return true;
  });

  ipcMain.handle('stack:delete', (_e, id: unknown) => {
    if (typeof id !== 'string') return false;
    stacks = stacks.filter((s) => s.id !== id);
    supervisor?.setStacks(stacks);
    saveConfig();
    pushState();
    return true;
  });

  ipcMain.handle('roots:pick', async () => {
    if (!win) return roots;
    const r = await dialog.showOpenDialog(win, {
      title: 'Add Project Root Folder',
      properties: ['openDirectory', 'multiSelections'],
    });
    if (!r.canceled && r.filePaths.length) {
      roots = Array.from(new Set([...roots, ...r.filePaths]));
      saveConfig();
      await refreshRepos();
      pushState();
    }
    return roots;
  });

  ipcMain.handle('roots:remove', async (_e, root: unknown) => {
    if (typeof root !== 'string') return roots;
    roots = roots.filter((r) => r !== root);
    saveConfig();
    await refreshRepos();
    pushState();
    return roots;
  });

  ipcMain.handle('repo:openFolder', (_e, p: unknown) => {
    if (typeof p === 'string' && fs.existsSync(p)) void shell.openPath(p);
  });
  ipcMain.handle('repo:openTerminal', (_e, p: unknown) => {
    if (typeof p !== 'string' || !fs.existsSync(p)) return;
    if (process.platform === 'win32') {
      spawn('wt.exe', ['-d', p], { detached: true, windowsHide: true, stdio: 'ignore' }).unref();
    } else {
      spawn('open', ['-a', 'Terminal', p], { detached: true, stdio: 'ignore' }).unref();
    }
  });
  ipcMain.handle('repo:openCode', (_e, p: unknown) => {
    if (typeof p !== 'string' || !fs.existsSync(p)) return;
    spawn(process.platform === 'win32' ? 'cmd.exe' : 'code',
      process.platform === 'win32' ? ['/c', 'code', p] : [p],
      { detached: true, windowsHide: true, stdio: 'ignore' }).on('error', () => { /* code CLI absent */ });
  });

  ipcMain.handle('env:reveal', (_e, repoPath: unknown, key: unknown) => {
    if (typeof repoPath !== 'string' || typeof key !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return null;
    const envPath = path.join(repoPath, '.env');
    const localPath = path.join(repoPath, '.env.local');
    const file = fs.existsSync(envPath) ? envPath : fs.existsSync(localPath) ? localPath : '';
    if (!file) return null;
    try {
      const line = fs.readFileSync(file, 'utf8').split(/\r?\n/)
        .find((l) => l.trim().startsWith(`${key}=`));
      return line ? line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '') : null;
    } catch { return null; }
  });

  ipcMain.handle('win:minimize', () => win?.minimize());
  ipcMain.handle('win:maximize', () => {
    if (!win) return;
    if (win.isMaximized()) win.unmaximize(); else win.maximize();
  });
  ipcMain.handle('win:close', () => win?.close());
}

async function refreshRepos() {
  try {
    repos = await scanRepos(roots);
    envs = readEnvInfo(repos);
  } catch { /* keep last good data */ }
}

async function refreshAll() {
  try { ports = await scanPorts(); } catch { /* */ }
  try { vitals = await readVitals(); } catch { /* */ }
  pushState();
}

app.whenReady().then(() => {
  configPath = path.join(app.getPath('userData'), 'config.json');
  loadConfig();
  registerIpc();

  supervisor = new ServiceSupervisor(
    stacks,
    (batch: LogLine[]) => win?.webContents.send('deck:logs', batch),
    (event: StackEvent) => win?.webContents.send('deck:event', event),
    () => pushState(),
  );

  createWindow();
  void refreshAll();
  void refreshRepos().then(pushState);

  setInterval(() => void refreshAll(), 2000);
  setInterval(() => void refreshRepos().then(pushState), 6000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  supervisor?.stopAll();
  supervisor?.dispose();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
