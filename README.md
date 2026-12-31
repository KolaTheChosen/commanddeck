# COMMANDDECK

**Dev desk command center.** A local-first Electron instrument that puts your processes, ports, stacks, logs, git worktrees, and `.env` hygiene on one animated mission-control surface.

![COMMANDDECK](assets/icon.png)

## Views

- **Mission Control** — a circular **Port Radar** instrument mapping 0–65535 as glowing beacons (angle = port, ring = system/registered/ephemeral range), with animated radar sweep, external-vs-loopback color coding, and expanding alert arcs on port conflicts. Alongside it: stack tiles with live log previews, radial system gauges (CPU/RAM/NET/DISK), and a cascade event feed.
- **Stack Orchestrator** — define stacks of services with commands, working directories, and dependencies. Launching plays a **topological cascade** across an animated dependency DAG; each node ignites in order and connectors flow with light. One-click tear-down kills the full process tree (`taskkill /T`). Includes a harmless 3-service heartbeat `Demo Pipeline` template so you can see the cascade immediately.
- **Log Constellation** — streaming, ANSI-colored multi-service tail with scope/level filtering, text search, and follow/pause.
- **Repos & Env Hygiene** — scans configured roots for git repos/worktrees with branch, dirty state, ahead/behind, and last commit; one-click Open Folder / Terminal / VS Code. Masked `.env` inspector diffs against `.env.example`, flags drift, surfaces key age, and supports per-key reveal.

## Design language — "Obsidian Telemetry"

Shared visual universe with [PULSEGRID](https://github.com/KolaTheChosen/pulsegrid): obsidian canvas, parallax wireframe grid, grain, scan sweep, HUD corner ticks, signal cyan / nominal lime / warning amber / critical rose. Spring-driven Framer Motion chrome + 60fps Canvas instruments; full `prefers-reduced-motion` support.

## Native data sources

| Source | Provides |
|---|---|
| `Get-NetTCPConnection` / `Get-NetUDPEndpoint` + `Get-Process` | Listening ports, PIDs, process names, conflicts |
| `systeminformation` | CPU, memory, network I/O, disk I/O |
| `child_process` + `taskkill /T /F` | Detached process supervision and full-tree teardown |
| `git` porcelain | Repo status, branch, ahead/behind, worktrees |
| Local `.env` / `.env.example` | Key inventory and drift (values masked in UI) |

Everything runs locally. Configuration (`roots`, `stacks`) is stored in Electron's `userData/config.json`. No telemetry leaves your machine.

## Install & run

```bash
npm install
npm run dev        # Vite renderer + Electron main
```

Production build:

```bash
npm run build
npm start
```

## Shortcuts

| Key | Action |
|---|---|
| `Ctrl+K` | Command palette |
| `1` / `2` / `3` / `4` | Switch views |
| `Esc` | Close palette / composer |

## Stack

Electron 33 · React 18 · TypeScript · Vite 5 · Tailwind CSS · Framer Motion · Canvas 2D · systeminformation

## Author

Created by [KolaTheChosen](https://github.com/KolaTheChosen) (Kolawole Joseph). MIT License.
