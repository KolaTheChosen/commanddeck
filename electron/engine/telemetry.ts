import si from 'systeminformation';
import type { SystemVitals } from './types';

let prevNet: { rx: number; tx: number; at: number } | null = null;

export async function readVitals(): Promise<SystemVitals> {
  const [cpu, mem, net, disk] = await Promise.all([
    si.currentLoad(),
    si.mem(),
    si.networkStats(),
    si.fsStats(),
  ]);
  const now = Date.now();
  const primaryNet = Array.isArray(net) ? net.find((n) => n.rx_bytes != null) || net[0] : net;
  let netRx = 0, netTx = 0;
  if (primaryNet) {
    const rx = Number(primaryNet.rx_bytes || 0);
    const tx = Number(primaryNet.tx_bytes || 0);
    if (prevNet) {
      const dt = Math.max(0.25, (now - prevNet.at) / 1000);
      netRx = Math.max(0, (rx - prevNet.rx) / dt);
      netTx = Math.max(0, (tx - prevNet.tx) / dt);
    }
    prevNet = { rx, tx, at: now };
  }
  const diskRead = Math.max(0, Number(disk?.rx_sec || 0));
  const diskWrite = Math.max(0, Number(disk?.wx_sec || 0));

  const usedGb = (mem.active || mem.used || 0) / 1024 ** 3;
  const totalGb = mem.total / 1024 ** 3;
  return {
    cpu: Math.round(cpu.currentLoad || 0),
    mem: Math.round((usedGb / Math.max(0.1, totalGb)) * 100),
    memUsedGb: Math.round(usedGb * 10) / 10,
    memTotalGb: Math.round(totalGb * 10) / 10,
    netRx, netTx, diskRead, diskWrite,
    uptime: Math.floor(process.uptime()),
    timestamp: now,
  };
}
