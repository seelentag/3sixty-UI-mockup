import { useState, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  CheckCircle, MapPin, Clock, Camera, AlertTriangle,
  Calendar as CalendarIcon, X, Phone, MessageSquare, Navigation,
  Briefcase, KeyRound, ChevronDown, Truck, Award, TrendingUp,
} from 'lucide-react';
import { useApp } from '../store/AppStore';
import { DEMO_TODAY, formatTime, parseTimeMinutes } from '../constants';
import { statusLabel, statusClass } from '../statusLabels';
import type { Job, Customer, Employee, Site } from '../types';

const COMPLETED_STATUSES = new Set(['Serviced', 'Payment Sent', 'Payment Received']);

const TRUCK_BADGE: Record<string, string> = {
  e1: 'text-truck1 bg-truck1/10 border-truck1/30',
  e2: 'text-truck2 bg-truck2/10 border-truck2/30',
  e3: 'text-truck3 bg-truck3/10 border-truck3/30',
  e4: 'text-truck4 bg-truck4/10 border-truck4/30',
};

const SHIFT_BY_DOW: Record<number, string | null> = {
  0: null,                  // Sun
  1: '8:00 AM – 4:00 PM',   // Mon
  2: '8:00 AM – 4:00 PM',
  3: '8:00 AM – 4:00 PM',
  4: '9:00 AM – 5:00 PM',
  5: '7:00 AM – 3:00 PM',
  6: null,                  // Sat
};

export default function TechnicianInterface() {
  const { employees } = useApp();
  const [activeTab, setActiveTab] = useState<'today' | 'performance' | 'schedule'>('today');
  const employee = employees.find(e => e.role === 'Technician') ?? employees[0];

  return (
    <div className="max-w-md mx-auto h-[calc(100vh-3.5rem)] flex flex-col bg-bg-dark -mt-4 -mx-4 sm:mt-0 sm:mx-auto sm:border border-border-subtle overflow-hidden relative">
      <TechHeader employee={employee} />

      <div className="flex border-b border-border-subtle shrink-0 bg-bg-panel">
        {([
          ['today', 'Today'],
          ['performance', 'Performance'],
          ['schedule', 'Schedule'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 py-3 text-[11px] font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px ${
              activeTab === id ? 'text-white border-white' : 'text-text-muted border-transparent hover:text-text-main'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto bg-bg-dark">
        {activeTab === 'today'       && <TodayView employee={employee} />}
        {activeTab === 'performance' && <PerformanceView employee={employee} />}
        {activeTab === 'schedule'    && <ScheduleView employee={employee} />}
      </div>
    </div>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function TechHeader({ employee }: { employee: Employee }) {
  const truckClass = employee.truckId ? TRUCK_BADGE[employee.truckId] : '';
  const dayLabel = new Date(DEMO_TODAY + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  });

  return (
    <div className="bg-bg-panel border-b border-border-subtle px-4 py-2.5 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-xs font-black text-white shrink-0">
          {employee.name.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-text-main truncate leading-tight">{employee.name}</div>
          <div className="text-[10px] text-text-muted uppercase tracking-widest">{dayLabel}</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {employee.truckId && (
          <span className={`text-[9px] uppercase tracking-wider font-bold border rounded-sm px-1.5 py-0.5 flex items-center gap-1 ${truckClass}`}>
            <Truck size={9}/> {employee.truckId.toUpperCase()}
          </span>
        )}
        <span className="text-[9px] uppercase tracking-wider font-bold border border-accent-green/30 bg-accent-green/10 text-accent-green rounded-sm px-1.5 py-0.5 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-green"/> On Clock
        </span>
      </div>
    </div>
  );
}

// ─── Today (active run) ───────────────────────────────────────────────────────
function TodayView({ employee }: { employee: Employee }) {
  const { jobs, customers } = useApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [protocolForId, setProtocolForId] = useState<string | null>(null);
  const [exceptionForId, setExceptionForId] = useState<string | null>(null);

  const todayJobs = useMemo(() =>
    jobs
      .filter(j => j.assignedTo === employee.id && j.date === DEMO_TODAY)
      .sort((a, b) => parseTimeMinutes(a.scheduledTime) - parseTimeMinutes(b.scheduledTime)),
    [jobs, employee.id]
  );

  const completed = todayJobs.filter(j => COMPLETED_STATUSES.has(j.status));
  const upcoming  = todayJobs.filter(j => !COMPLETED_STATUSES.has(j.status));
  const currentJob = upcoming[0];
  const effectiveExpanded = expandedId ?? currentJob?.id ?? null;

  const totalMin     = todayJobs.reduce((s, j) => s + j.estimatedTime + j.estimatedDriveTime, 0);
  const remainingMin = upcoming.reduce((s, j) => s + j.estimatedTime + j.estimatedDriveTime, 0);
  const dayRev       = todayJobs.reduce((s, j) => s + j.price, 0);

  if (todayJobs.length === 0) {
    return (
      <div className="p-6 text-center mt-10 space-y-2">
        <CalendarIcon size={32} className="text-text-muted mx-auto opacity-50"/>
        <p className="text-sm text-text-main font-bold">No jobs on the board today.</p>
        <p className="text-xs text-text-muted">Dispatch will push assignments here as they come in.</p>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3 pb-6">
      <div className="grid grid-cols-3 gap-2">
        <SummaryStat label="Jobs"      value={`${completed.length}/${todayJobs.length}`} sublabel="Completed" />
        <SummaryStat label="Day Rev"   value={`$${dayRev.toLocaleString()}`} sublabel="Booked" accent="text-accent-green" />
        <SummaryStat label="Time Left" value={`${(remainingMin / 60).toFixed(1)}h`} sublabel={`of ${(totalMin / 60).toFixed(1)}h`} />
      </div>

      <div className="space-y-2">
        {todayJobs.map((j, idx) => {
          const customer = customers.find(c => c.id === j.customerId);
          const site = customer?.sites?.find(s => s.id === j.siteId);
          const isCompleted = COMPLETED_STATUSES.has(j.status);
          const isCurrent = j.id === currentJob?.id;
          const expanded = effectiveExpanded === j.id;
          return (
            <JobCard
              key={j.id}
              index={idx + 1}
              total={todayJobs.length}
              job={j}
              customer={customer}
              site={site}
              isCurrent={isCurrent}
              isCompleted={isCompleted}
              expanded={expanded}
              onToggle={() => setExpandedId(expanded ? null : j.id)}
              onCloseOut={() => { setProtocolForId(j.id); setExceptionForId(null); }}
              onException={() => { setExceptionForId(j.id); setProtocolForId(null); }}
            />
          );
        })}
      </div>

      {protocolForId  && <CloseOutChecklist jobId={protocolForId}  onClose={() => setProtocolForId(null)} />}
      {exceptionForId && <ExceptionForm     jobId={exceptionForId} onClose={() => setExceptionForId(null)} />}
    </div>
  );
}

function SummaryStat({ label, value, sublabel, accent }: { label: string; value: string; sublabel?: string; accent?: string }) {
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm p-2">
      <div className="text-[9px] text-text-muted uppercase tracking-widest font-bold mb-0.5">{label}</div>
      <div className={`text-base font-black tracking-tight ${accent ?? 'text-text-main'}`}>{value}</div>
      {sublabel && <div className="text-[9px] text-text-muted">{sublabel}</div>}
    </div>
  );
}

function JobCard({
  index, total, job, customer, site, isCurrent, isCompleted, expanded,
  onToggle, onCloseOut, onException,
}: {
  index: number; total: number;
  job: Job; customer?: Customer; site?: Site;
  isCurrent: boolean; isCompleted: boolean; expanded: boolean;
  onToggle: () => void; onCloseOut: () => void; onException: () => void;
}) {
  const leftAccent = isCurrent
    ? 'border-l-4 border-l-white'
    : isCompleted
    ? 'border-l-4 border-l-accent-green/50'
    : 'border-l-4 border-l-border-subtle';

  return (
    <div className={`bg-bg-panel border border-border-subtle ${leftAccent} rounded-sm overflow-hidden`}>
      <button onClick={onToggle} className="w-full p-3 text-left transition-colors hover:bg-bg-card">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[9px] font-bold text-text-muted shrink-0">{index}/{total}</span>
            <span className={`text-sm font-bold truncate ${isCompleted ? 'text-text-muted line-through' : 'text-text-main'}`}>
              {customer?.name ?? '—'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-mono text-text-muted">{formatTime(job.scheduledTime)}</span>
            <ChevronDown size={12} className={`text-text-muted transition-transform ${expanded ? 'rotate-180' : ''}`}/>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pl-6">
          <span className="text-xs text-text-muted truncate">{job.title}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {customer?.requiresCallback && <AlertTriangle size={10} className="text-accent-red"/>}
            <Badge label={statusLabel(job.status)} color={statusClass(job.status)} />
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border-subtle p-3 space-y-3 bg-bg-card/40">
          <div className="space-y-1.5">
            <InfoLine icon={<MapPin size={11} className="text-accent-cyan"/>} text={site?.address ?? customer?.address ?? '—'} />
            <InfoLine icon={<Clock size={11} className="text-text-muted"/>}   text={`${job.estimatedTime}m on-site · ${job.estimatedDriveTime}m drive`} />
            {site?.label && <InfoLine icon={<Briefcase size={11} className="text-text-muted"/>} text={site.label} />}
          </div>

          {(site?.gateCode || site?.hazards || site?.parkingNotes || customer?.callbackNote) && (
            <div className="space-y-1.5 border-t border-border-subtle pt-2">
              {site?.gateCode && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <KeyRound size={10} className="text-accent-amber shrink-0"/>
                  <span className="text-text-muted">Gate code</span>
                  <span className="font-mono font-bold text-text-main">{site.gateCode}</span>
                </div>
              )}
              {site?.hazards && (
                <div className="flex gap-1.5 text-[11px]">
                  <AlertTriangle size={10} className="text-accent-amber shrink-0 mt-0.5"/>
                  <span className="text-text-main">{site.hazards}</span>
                </div>
              )}
              {site?.parkingNotes && (
                <div className="flex gap-1.5 text-[11px]">
                  <MapPin size={10} className="text-accent-cyan shrink-0 mt-0.5"/>
                  <span className="text-text-muted">{site.parkingNotes}</span>
                </div>
              )}
              {customer?.callbackNote && (
                <div className="flex gap-1.5 text-[11px] bg-accent-red/5 border border-accent-red/20 p-2 rounded-sm">
                  <AlertTriangle size={10} className="text-accent-red shrink-0 mt-0.5"/>
                  <span className="text-text-main">{customer.callbackNote}</span>
                </div>
              )}
            </div>
          )}

          {job.notes && (
            <div className="border-t border-border-subtle pt-2">
              <div className="text-[9px] font-bold uppercase tracking-widest text-text-muted mb-1">Job Notes</div>
              <p className="text-xs text-text-main">{job.notes}</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <QuickAction icon={<Navigation size={12}/>}     label="Navigate" />
            <QuickAction icon={<Phone size={12}/>}          label="Call" />
            <QuickAction icon={<MessageSquare size={12}/>}  label="Text" />
          </div>

          {!isCompleted && (
            <div className="flex gap-2 pt-1">
              <button
                onClick={onCloseOut}
                className="flex-1 bg-white text-bg-dark font-black py-2.5 rounded-sm transition-colors hover:bg-white/90 flex items-center justify-center gap-1.5 uppercase tracking-wider text-[10px]"
              >
                <CheckCircle size={12}/> Close Out Job
              </button>
              <button
                onClick={onException}
                className="w-11 bg-bg-dark border border-border-subtle hover:border-accent-red hover:text-accent-red text-text-muted rounded-sm transition-colors flex items-center justify-center"
                title="Flag this job"
              >
                <AlertTriangle size={14}/>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InfoLine({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-text-main">
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{text}</span>
    </div>
  );
}

function QuickAction({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <button className="bg-bg-dark border border-border-subtle text-text-muted hover:text-text-main hover:border-white/20 transition-colors rounded-sm py-2 text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5">
      {icon}{label}
    </button>
  );
}

// ─── Performance ──────────────────────────────────────────────────────────────
function PerformanceView({ employee }: { employee: Employee }) {
  const { jobs } = useApp();
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('month');

  const allMyJobs = jobs.filter(j => j.assignedTo === employee.id);
  const today = new Date(DEMO_TODAY + 'T00:00:00');
  const periodStart = (() => {
    if (period === 'all') return null;
    const d = new Date(today);
    d.setDate(d.getDate() - (period === 'week' ? 7 : 30));
    return d;
  })();

  const myJobs = periodStart
    ? allMyJobs.filter(j => j.date && new Date(j.date + 'T00:00:00') >= periodStart)
    : allMyJobs;

  const completed = myJobs.filter(j => COMPLETED_STATUSES.has(j.status));
  const totalRevenue = completed.reduce((s, j) => s + j.price, 0);
  const exceptions = myJobs.filter(j => j.status === 'Exceptions').length;
  const callbacks = myJobs.filter(j =>
    j.communications.some(c => c.direction === 'inbound' && /reschedule|callback|complaint/i.test(c.content))
  ).length;
  const denom = Math.max(myJobs.length, 1);
  const cleanCount = Math.max(0, myJobs.length - exceptions - callbacks);
  const qcPass = Math.min(100, Math.round((cleanCount / denom) * 100));
  const callbackRate = ((callbacks / denom) * 100).toFixed(1);
  const onTime = completed.filter(j => (j.actualTime ?? 0) <= j.estimatedTime).length;
  const punctuality = completed.length > 0 ? Math.round((onTime / completed.length) * 100) : 100;
  const commissionRate = employee.commissionRate ?? 0.5;
  const take = Math.round(totalRevenue * commissionRate);
  const upsells = myJobs.filter(j => j.tags?.includes('upsell')).length;
  const avgTicket = completed.length > 0 ? Math.round(totalRevenue / completed.length) : 0;

  return (
    <div className="p-3 space-y-3">
      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white font-black text-xl">
          {employee.name.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-base font-black text-text-main truncate">{employee.name}</div>
          <div className="text-[10px] text-text-muted uppercase tracking-widest">
            {employee.role} · since {new Date(employee.hireDate).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          </div>
        </div>
      </div>

      <div className="flex border border-border-subtle rounded-sm overflow-hidden bg-bg-panel">
        {([
          ['week',  'Last 7 Days'],
          ['month', 'Last 30 Days'],
          ['all',   'All Time'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setPeriod(id)}
            className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              period === id ? 'bg-white/10 text-white' : 'text-text-muted hover:text-text-main hover:bg-bg-card'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-1">
        <div className="flex justify-between items-baseline">
          <span className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Estimated Earnings</span>
          <span className="text-[10px] text-text-muted">{Math.round(commissionRate * 100)}% commission</span>
        </div>
        <div className="text-2xl font-black text-accent-green tracking-tight">${take.toLocaleString()}</div>
        <div className="text-[10px] text-text-muted">
          on ${totalRevenue.toLocaleString()} booked · {completed.length} completed job{completed.length === 1 ? '' : 's'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatCard title="Jobs Done" value={`${completed.length}`} sub={`of ${myJobs.length}`}        icon={<CheckCircle size={13}/>} accent="text-text-main" />
        <StatCard title="On Time"   value={`${punctuality}%`}     sub="vs estimate"                  icon={<Clock size={13}/>}       accent={punctuality >= 90 ? 'text-accent-green' : 'text-accent-amber'} />
        <StatCard title="QC Pass"   value={`${qcPass}%`}          sub={`${cleanCount}/${denom} clean`} icon={<Award size={13}/>}     accent="text-accent-green" />
        <StatCard title="Upsells"   value={`${upsells}`}          sub="Tagged this period"           icon={<TrendingUp size={13}/>}  accent="text-text-main" />
      </div>

      <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
        <div className="px-3 py-2 border-b border-border-subtle bg-bg-card text-[10px] font-bold text-text-muted uppercase tracking-widest">
          Performance Detail
        </div>
        <MetricRow label="Callback Rate" value={`${callbackRate}%`} sub={`${callbacks} of ${denom} jobs`}        accent={Number(callbackRate) > 5 ? 'text-accent-red' : 'text-accent-green'} />
        <MetricRow label="QC Pass Rate"  value={`${qcPass}%`}       sub={`${exceptions} exception${exceptions === 1 ? '' : 's'}`} accent="text-accent-green" />
        <MetricRow label="Punctuality"   value={`${punctuality}%`}  sub="finished on or before estimate"        accent="text-accent-cyan" />
        <MetricRow label="Avg Ticket"    value={`$${avgTicket.toLocaleString()}`} sub="per completed job"        accent="text-text-main" />
      </div>
    </div>
  );
}

function StatCard({ title, value, sub, icon, accent }: { title: string; value: string; sub?: string; icon: ReactNode; accent?: string }) {
  return (
    <div className="bg-bg-panel border border-border-subtle p-3 rounded-sm">
      <div className="flex justify-between items-start mb-1">
        <span className="text-[10px] text-text-muted uppercase tracking-widest font-bold">{title}</span>
        <span className={accent}>{icon}</span>
      </div>
      <div className={`text-xl font-black tracking-tight ${accent ?? 'text-text-main'}`}>{value}</div>
      {sub && <div className="text-[9px] text-text-muted uppercase tracking-wider mt-0.5">{sub}</div>}
    </div>
  );
}

function MetricRow({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="px-3 py-2.5 border-b border-border-subtle last:border-0 flex justify-between items-center">
      <span className="text-xs text-text-main">{label}</span>
      <div className="text-right">
        <span className={`text-sm font-bold ${accent ?? 'text-text-main'}`}>{value}</span>
        {sub && <span className="text-[9px] text-text-muted block">{sub}</span>}
      </div>
    </div>
  );
}

// ─── Schedule ─────────────────────────────────────────────────────────────────
function ScheduleView({ employee }: { employee: Employee }) {
  const { jobs } = useApp();
  const [showRequest, setShowRequest] = useState(false);

  const today = new Date(DEMO_TODAY + 'T00:00:00');
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    return d;
  });

  return (
    <div className="p-3 space-y-3">
      <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
        <div className="px-3 py-2 border-b border-border-subtle bg-bg-card flex justify-between items-center">
          <h3 className="text-[10px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-1.5">
            <CalendarIcon size={11}/> 7-Day Outlook
          </h3>
          <span className="text-[9px] text-text-muted font-mono">
            {today.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        </div>
        <div className="divide-y divide-border-subtle">
          {days.map((d, i) => {
            const dateStr = d.toISOString().slice(0, 10);
            const dow = d.getDay();
            const shift = SHIFT_BY_DOW[dow];
            const isToday = i === 0;
            const dayJobs = jobs.filter(j => j.assignedTo === employee.id && j.date === dateStr);
            const dayLabel = isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'long' });
            const dateSub  = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            return (
              <div key={dateStr} className={`p-3 flex justify-between items-center ${isToday ? 'bg-white/[0.03]' : ''}`}>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-text-main flex items-center gap-1.5">
                    {dayLabel}
                    <span className="text-[9px] text-text-muted font-normal">{dateSub}</span>
                  </div>
                  <div className="text-[11px] text-text-muted">
                    {shift ? `${shift} · ${dayJobs.length} job${dayJobs.length === 1 ? '' : 's'} booked` : 'Day off'}
                  </div>
                </div>
                {shift
                  ? <Badge label="Working" color="text-accent-green bg-accent-green/10 border-accent-green/30" />
                  : <Badge label="Off"     color="text-text-muted bg-bg-dark border-border-subtle" />}
              </div>
            );
          })}
        </div>
      </div>

      {showRequest
        ? <TimeOffForm onCancel={() => setShowRequest(false)} />
        : (
          <button
            onClick={() => setShowRequest(true)}
            className="w-full bg-bg-panel border border-border-subtle text-text-main py-3 rounded-sm text-xs font-bold uppercase tracking-wider hover:border-white/20 hover:bg-bg-card transition-colors flex justify-center items-center gap-2"
          >
            <CalendarIcon size={13}/> Submit Time-Off Request
          </button>
        )
      }

      <div className="text-[10px] text-text-muted text-center italic">
        Shift changes are approved by your dispatcher within one business day.
      </div>
    </div>
  );
}

function TimeOffForm({ onCancel }: { onCancel: () => void }) {
  const [type, setType] = useState<string>('');
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      <div className="px-3 py-2 border-b border-border-subtle bg-bg-card flex justify-between items-center">
        <h3 className="text-[10px] font-bold text-text-main uppercase tracking-widest">Time-Off Request</h3>
        <button onClick={onCancel} className="text-text-muted hover:text-text-main"><X size={14}/></button>
      </div>
      <div className="p-3 space-y-3">
        <div>
          <label className="block text-[9px] text-text-muted uppercase tracking-widest font-bold mb-1.5">Dates</label>
          <div className="flex gap-2 items-center">
            <input
              type="date"
              defaultValue={DEMO_TODAY}
              className="flex-1 bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none"
            />
            <span className="text-text-muted text-xs">to</span>
            <input
              type="date"
              className="flex-1 bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-[9px] text-text-muted uppercase tracking-widest font-bold mb-1.5">Type</label>
          <div className="grid grid-cols-3 gap-1.5">
            {['PTO', 'Sick', 'Unpaid'].map(t => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`text-[10px] font-bold uppercase tracking-wider py-1.5 rounded-sm border transition-colors ${
                  type === t ? 'bg-white/10 border-white/30 text-white' : 'bg-bg-dark border-border-subtle text-text-muted hover:text-text-main hover:border-white/20'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-[9px] text-text-muted uppercase tracking-widest font-bold mb-1.5">Note (optional)</label>
          <textarea
            placeholder="A short note for your supervisor…"
            className="w-full bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none h-16 resize-none"
          />
        </div>
        <button
          disabled={!type}
          className="w-full bg-white text-bg-dark py-2.5 rounded-sm text-[11px] font-black uppercase tracking-wider hover:bg-white/90 disabled:opacity-50 transition-colors"
        >
          Submit Request
        </button>
      </div>
    </div>
  );
}

// ─── Close-out & Exception flows ──────────────────────────────────────────────
function CloseOutChecklist({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const { jobs, customers, setJobStatus } = useApp();
  const [hasDamage, setHasDamage] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const job = jobs.find(j => j.id === jobId);
  const customer = job ? customers.find(c => c.id === job.customerId) : undefined;
  if (!job) return null;

  const handleSubmit = () => {
    setSubmitting(true);
    setJobStatus(jobId, 'Serviced');
    setTimeout(() => { setSubmitting(false); onClose(); }, 400);
  };

  return (
    <div className="absolute inset-0 bg-bg-dark/85 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center">
      <div className="bg-bg-panel border border-border-subtle rounded-sm w-full sm:max-w-md max-h-[95%] flex flex-col">
        <div className="px-4 py-3 border-b border-border-subtle bg-bg-card flex justify-between items-center shrink-0">
          <div className="min-w-0">
            <h3 className="text-[11px] font-black text-text-main uppercase tracking-widest">Job Close-Out</h3>
            <p className="text-[10px] text-text-muted truncate">{customer?.name} · {job.title}</p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-main shrink-0"><X size={16}/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <ChecklistSection title="Scope Delivered">
            <CheckLabel defaultChecked label="Exterior windows — as quoted" />
            <CheckLabel label="Add-on: interior windows (mark as upsell)" />
          </ChecklistSection>

          <ChecklistSection title="Equipment Stowed">
            <CheckLabel label="Water-fed pole stored & locked" />
            <CheckLabel label="RO/DI filter capped and dry" />
            <CheckLabel label="Ladders strapped to roof rack" />
          </ChecklistSection>

          <ChecklistSection title="Quality Pass">
            <CheckLabel label="Frames and sills wiped clean" />
            <CheckLabel label="Screens reinstalled" />
            <CheckLabel label="Furniture and mats returned" />
            <CheckLabel label="No streaks at customer eye-line" />
          </ChecklistSection>

          <ChecklistSection title="Damage or Issues">
            <div className="flex gap-2 mb-2">
              <button
                onClick={() => setHasDamage(false)}
                className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-sm transition-colors border ${
                  hasDamage === false ? 'bg-accent-green/10 border-accent-green text-accent-green' : 'bg-bg-dark border-border-subtle text-text-muted hover:border-white/20'
                }`}
              >
                None
              </button>
              <button
                onClick={() => setHasDamage(true)}
                className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-sm transition-colors border ${
                  hasDamage === true ? 'bg-accent-amber/10 border-accent-amber text-accent-amber' : 'bg-bg-dark border-border-subtle text-text-muted hover:border-white/20'
                }`}
              >
                Found Issue
              </button>
            </div>
            {hasDamage && (
              <div className="space-y-2">
                <textarea
                  placeholder="Describe what you found — e.g. pre-existing scratch on south-facing glass."
                  className="w-full p-2 bg-bg-dark border border-border-subtle text-text-main text-xs rounded-sm focus:border-white/30 focus:outline-none min-h-[60px] resize-none"
                />
                <button className="w-full border border-dashed border-border-subtle text-text-muted hover:text-text-main hover:border-white/20 rounded-sm py-2.5 transition-colors flex justify-center items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                  <Camera size={13}/> Attach Photos
                </button>
              </div>
            )}
          </ChecklistSection>

          <ChecklistSection title="Notes">
            <div className="space-y-2">
              <div>
                <span className="text-[9px] text-text-muted uppercase tracking-widest block mb-1">Customer-Visible</span>
                <textarea
                  placeholder="Shown on the invoice and customer portal."
                  className="w-full bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none h-14 resize-none"
                />
              </div>
              <div>
                <span className="text-[9px] text-text-muted uppercase tracking-widest block mb-1">Internal Only</span>
                <textarea
                  placeholder="Gate-code change, parking tip, customer quirks…"
                  className="w-full bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none h-14 resize-none"
                />
              </div>
            </div>
          </ChecklistSection>

          <label className="flex items-center gap-2 text-xs text-text-main cursor-pointer bg-bg-dark p-2.5 rounded-sm border border-border-subtle">
            <input type="checkbox" className="w-4 h-4 accent-white"/>
            Flag for follow-up — recommend a callback or reservice
          </label>
        </div>

        <div className="p-3 border-t border-border-subtle shrink-0">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full bg-white text-bg-dark font-black py-3 rounded-sm transition-colors hover:bg-white/90 disabled:opacity-50 flex justify-center items-center gap-2 uppercase tracking-widest text-xs"
          >
            <CheckCircle size={14}/> {submitting ? 'Submitting…' : 'Submit & Mark Serviced'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ChecklistSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[9px] font-bold text-text-muted uppercase tracking-widest mb-2">{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function CheckLabel({ label, defaultChecked }: { label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-xs text-text-main cursor-pointer bg-bg-dark p-2 rounded-sm border border-border-subtle hover:border-white/10 transition-colors">
      <input type="checkbox" defaultChecked={defaultChecked} className="w-4 h-4 accent-white"/>
      {label}
    </label>
  );
}

function ExceptionForm({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const { jobs, customers, setJobStatus } = useApp();
  const [reason, setReason] = useState('');
  const job = jobs.find(j => j.id === jobId);
  const customer = job ? customers.find(c => c.id === job.customerId) : undefined;
  if (!job) return null;

  const handleSubmit = () => {
    setJobStatus(jobId, 'Exceptions');
    onClose();
  };

  return (
    <div className="absolute inset-0 bg-bg-dark/85 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center">
      <div className="bg-bg-panel border border-border-subtle rounded-sm w-full sm:max-w-md flex flex-col">
        <div className="px-4 py-3 border-b border-border-subtle bg-bg-card flex justify-between items-center">
          <div className="min-w-0">
            <h3 className="text-[11px] font-black text-accent-red uppercase tracking-widest flex items-center gap-1.5">
              <AlertTriangle size={13}/> Flag Job
            </h3>
            <p className="text-[10px] text-text-muted truncate">{customer?.name} · {job.title}</p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-main shrink-0"><X size={16}/></button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-[11px] text-text-muted">
            Flagging puts this job on hold and notifies dispatch. Use it for anything you can't resolve on-site.
          </p>

          <div>
            <label className="block text-[9px] text-text-muted uppercase tracking-widest font-bold mb-1.5">Reason</label>
            <div className="grid grid-cols-2 gap-1.5">
              {['Weather', 'Access Denied', 'Equipment Failure', 'Customer Cancelled', 'Underscoped', 'Other'].map(r => (
                <button
                  key={r}
                  onClick={() => setReason(r)}
                  className={`py-2 text-[10px] font-bold uppercase tracking-wider border rounded-sm transition-colors ${
                    reason === r ? 'bg-accent-red/10 border-accent-red text-accent-red' : 'bg-bg-dark border-border-subtle text-text-muted hover:border-white/20 hover:text-text-main'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[9px] text-text-muted uppercase tracking-widest font-bold mb-1.5">Details</label>
            <textarea
              placeholder="What happened? What does dispatch need to know?"
              className="w-full bg-bg-dark border border-border-subtle rounded-sm p-2 text-xs text-text-main focus:border-white/30 focus:outline-none h-20 resize-none"
            />
          </div>
        </div>

        <div className="p-3 border-t border-border-subtle">
          <button
            onClick={handleSubmit}
            disabled={!reason}
            className="w-full bg-accent-red/90 hover:bg-accent-red text-white font-black py-3 rounded-sm transition-colors uppercase tracking-widest text-xs disabled:opacity-50"
          >
            Submit & Hold Job
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Shared ───────────────────────────────────────────────────────────────────
function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`text-[9px] px-1.5 py-0.5 rounded-sm uppercase tracking-wider font-bold border ${color}`}>{label}</span>
  );
}
