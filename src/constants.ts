// Single source of truth for the mockup's "today".
// Mock data is clustered around this date so the UI has populated demos.
export const DEMO_TODAY = '2026-04-08';

export function isToday(dateStr: string | null | undefined): boolean {
  return !!dateStr && dateStr === DEMO_TODAY;
}

export function formatTime(t: string | null | undefined): string {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h)) return '—';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hour12}:${String(m ?? 0).padStart(2, '0')} ${ampm}`;
}

export function parseTimeMinutes(t: string | null | undefined): number {
  if (!t) return 24 * 60;
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function formatDemoToday(): string {
  const d = new Date(DEMO_TODAY + 'T00:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
