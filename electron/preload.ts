import { contextBridge, ipcRenderer } from 'electron';
import type { DeckState, LogLine, StackDef, StackEvent } from './engine/types';

const api = {
  getState: () => ipcRenderer.invoke('deck:getState') as Promise<DeckState>,
  refresh: () => ipcRenderer.invoke('deck:refresh') as Promise<DeckState>,
  launchStack: (id: string) => ipcRenderer.invoke('stack:launch', id),
  teardownStack: (id: string) => ipcRenderer.invoke('stack:teardown', id),
  startService: (id: string) => ipcRenderer.invoke('service:start', id),
  stopService: (id: string) => ipcRenderer.invoke('service:stop', id),
  createStack: (stack: Partial<StackDef>) => ipcRenderer.invoke('stack:create', stack) as Promise<boolean>,
  deleteStack: (id: string) => ipcRenderer.invoke('stack:delete', id) as Promise<boolean>,
  pickRoots: () => ipcRenderer.invoke('roots:pick') as Promise<string[]>,
  removeRoot: (root: string) => ipcRenderer.invoke('roots:remove', root) as Promise<string[]>,
  openFolder: (p: string) => ipcRenderer.invoke('repo:openFolder', p),
  openTerminal: (p: string) => ipcRenderer.invoke('repo:openTerminal', p),
  openCode: (p: string) => ipcRenderer.invoke('repo:openCode', p),
  revealEnv: (repoPath: string, key: string) => ipcRenderer.invoke('env:reveal', repoPath, key) as Promise<string | null>,
  onState: (cb: (s: DeckState) => void) => { ipcRenderer.on('deck:state', (_e, s) => cb(s)); return () => ipcRenderer.removeAllListeners('deck:state'); },
  onLogs: (cb: (batch: LogLine[]) => void) => { ipcRenderer.on('deck:logs', (_e, b) => cb(b)); return () => ipcRenderer.removeAllListeners('deck:logs'); },
  onEvent: (cb: (e: StackEvent) => void) => { ipcRenderer.on('deck:event', (_e, e) => cb(e)); return () => ipcRenderer.removeAllListeners('deck:event'); },
  minimize: () => ipcRenderer.invoke('win:minimize'),
  maximize: () => ipcRenderer.invoke('win:maximize'),
  close: () => ipcRenderer.invoke('win:close'),
};

contextBridge.exposeInMainWorld('commanddeck', api);
export type CommandDeckApi = typeof api;
