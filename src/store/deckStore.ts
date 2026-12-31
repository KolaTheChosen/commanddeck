import { useSyncExternalStore } from 'react';
import type { DeckState, EnvInfo, LogLine, RepoInfo, ServiceState, StackDef, StackEvent } from '../types';

// Stable empty references for useSyncExternalStore selectors (avoid render loops)
export const EMPTY_LOGS: LogLine[] = [];
export const EMPTY_EVENTS: StackEvent[] = [];
export const EMPTY_SERVICES: ServiceState[] = [];
export const EMPTY_STACKS: StackDef[] = [];
export const EMPTY_REPOS: RepoInfo[] = [];
export const EMPTY_ENVS: EnvInfo[] = [];
export const EMPTY_ROOTS: string[] = [];

export type ViewId = 'mission' | 'stacks' | 'logs' | 'repos';

export interface DeckUiState {
  data: DeckState | null;
  view: ViewId;
  selectedStackId: string | null;
  selectedPort: number | null;
  paletteOpen: boolean;
  createOpen: boolean;
  reducedMotion: boolean;
  vitalsHistory: number[];
  lastEvent: StackEvent | null;
}

const initial: DeckUiState = {
  data: null, view: 'mission', selectedStackId: null, selectedPort: null,
  paletteOpen: false, createOpen: false, reducedMotion: false,
  vitalsHistory: [], lastEvent: null,
};

type Listener = () => void;

class DeckStore {
  state: DeckUiState = { ...initial };
  private listeners = new Set<Listener>();

  subscribe = (cb: Listener) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };
  getState = () => this.state;
  set = (patch: Partial<DeckUiState>) => {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  };
  pushState = (data: DeckState) => {
    const load = data.vitals.cpu * 0.5 + data.vitals.mem * 0.5;
    const history = [...this.state.vitalsHistory, load].slice(-90);
    this.state = { ...this.state, data, vitalsHistory: history };
    this.listeners.forEach((l) => l());
  };
  pushLogs = (batch: LogLine[]) => {
    if (!this.state.data) return;
    const logs = [...this.state.data.logs, ...batch].slice(-1500);
    this.state = { ...this.state, data: { ...this.state.data, logs } };
    this.listeners.forEach((l) => l());
  };
  pushEvent = (e: StackEvent) => this.set({ lastEvent: e });
}

export const deck = new DeckStore();

export function useDeck<T>(selector: (s: DeckUiState) => T): T {
  return useSyncExternalStore(deck.subscribe, () => selector(deck.state), () => selector(deck.state));
}
