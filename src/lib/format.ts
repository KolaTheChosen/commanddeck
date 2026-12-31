export function formatBytes(bytes: number, decimals = 1): string {
  if (!isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
}

export function formatRate(bytesPerSec: number): string {
  if (!isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatAgo(ts: number): string {
  if (!ts) return 'never';
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return `${h}h ago`;
}

const ANSI: Record<string, string> = {
  '31': '#FF5C7A', '32': '#A6FF6B', '33': '#FFB84D',
  '34': '#53C8FF', '35': '#B98BFF', '36': '#3DE2FF',
  '90': '#73849C', '1': '#E6F1FF',
};

export function ansiToSpans(text: string): Array<{ text: string; color?: string; bold?: boolean }> {
  const clean = text.replace(/\u001b\[([0-9;]*)m/g, (_, codes: string) => `\u0001${codes}\u0002`);
  const parts = clean.split(/(\u0001[0-9;]*\u0002)/);
  let color: string | undefined;
  let bold = false;
  const out: Array<{ text: string; color?: string; bold?: boolean }> = [];
  for (const p of parts) {
    if (p.startsWith('\u0001')) {
      const codes = p.slice(1, -1).split(';');
      color = undefined; bold = false;
      for (const c of codes) {
        if (c === '0') { color = undefined; bold = false; }
        else if (c === '1') bold = true;
        else if (ANSI[c]) color = ANSI[c];
      }
      continue;
    }
    if (p) out.push({ text: p.replace(/\u001b\[[0-9;]*m/g, ''), color, bold });
  }
  return out;
}
