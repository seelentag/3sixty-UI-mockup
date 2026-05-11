import type { JobStatus } from './types';

// Canonical labels for the job lifecycle. Use these everywhere instead of
// inventing new vocabulary in each view.
export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  Lead:               'Quote Request',
  Quote:              'Quote Sent',
  Approved:           'Approved',
  Scheduled:          'Scheduled',
  Serviced:           'Serviced',
  'Payment Sent':     'Invoice Sent',
  'Payment Received': 'Paid',
  Exceptions:         'On Hold',
};

export const JOB_STATUS_CLASS: Record<JobStatus, string> = {
  Lead:               'text-accent-purple bg-accent-purple/10 border-accent-purple/30',
  Quote:              'text-accent-amber  bg-accent-amber/10  border-accent-amber/30',
  Approved:           'text-accent-orange bg-accent-orange/10 border-accent-orange/30',
  Scheduled:          'text-white         bg-white/10         border-white/20',
  Serviced:           'text-accent-cyan   bg-accent-cyan/10   border-accent-cyan/30',
  'Payment Sent':     'text-accent-blue   bg-accent-blue/10   border-accent-blue/30',
  'Payment Received': 'text-accent-green  bg-accent-green/10  border-accent-green/30',
  Exceptions:         'text-accent-red    bg-accent-red/10    border-accent-red/30',
};

export function statusLabel(s: JobStatus | string): string {
  return (JOB_STATUS_LABEL as Record<string, string>)[s] ?? s;
}

export function statusClass(s: JobStatus | string): string {
  return (JOB_STATUS_CLASS as Record<string, string>)[s] ?? 'text-text-muted bg-bg-dark border-border-subtle';
}
