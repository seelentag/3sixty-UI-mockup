import { useMemo, useState } from 'react';
import { Clock, RefreshCw, ChevronLeft, ChevronRight, Maximize2, Minimize2, MapPin, AlertTriangle, Truck, Cloud, CloudRain, Sun, Wind, Droplet } from 'lucide-react';
import { useApp } from '../store/AppStore';
import { DEMO_TODAY, formatTime, parseTimeMinutes } from '../constants';
import type { Job } from '../types';

const DAY_START_MIN = 6 * 60;   // 6 AM
const DAY_END_MIN   = 18 * 60;  // 6 PM
const DAY_SPAN_MIN  = DAY_END_MIN - DAY_START_MIN;

const TRUCK_COLORS: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  e1: { bg: 'bg-truck1/15', border: 'border-truck1/40', text: 'text-truck1', dot: 'bg-truck1' },
  e2: { bg: 'bg-truck2/15', border: 'border-truck2/40', text: 'text-truck2', dot: 'bg-truck2' },
  e3: { bg: 'bg-truck3/15', border: 'border-truck3/40', text: 'text-truck3', dot: 'bg-truck3' },
  e4: { bg: 'bg-truck4/15', border: 'border-truck4/40', text: 'text-truck4', dot: 'bg-truck4' },
};

function jobLeftPct(scheduledTime: string | null | undefined): number {
  const m = parseTimeMinutes(scheduledTime);
  return Math.max(0, ((m - DAY_START_MIN) / DAY_SPAN_MIN) * 100);
}

function jobWidthPct(durationMin: number): number {
  return Math.max(2, (durationMin / DAY_SPAN_MIN) * 100);
}

export default function DispatchView() {
  const { jobs, customers, employees, vans, assignJob } = useApp();
  const [selectedDate, setSelectedDate] = useState(DEMO_TODAY);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  const dayJobs = useMemo(() => jobs.filter(j => j.date === selectedDate), [jobs, selectedDate]);
  const unassignedJobs = jobs.filter(j => !j.assignedTo);
  const techs = employees.filter(e => e.role === 'Technician');

  const shiftDate = (delta: number) => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const dayLabel = new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });

  const totalRev = dayJobs.reduce((s, j) => s + (j.assignedTo ? j.price : 0), 0);
  const totalDriveMin = dayJobs.reduce((s, j) => s + (j.assignedTo ? j.estimatedDriveTime : 0), 0);

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col gap-2 relative">

      {isMapExpanded && (
        <ExpandedMap onClose={() => setIsMapExpanded(false)} dayJobs={dayJobs} customers={customers} employees={techs} />
      )}

      <WeatherStrip date={selectedDate} />

      {/* Top Toolbar */}
      <div className="bg-bg-panel border border-border-subtle p-2 flex justify-between items-center shrink-0 rounded-sm">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-bold text-text-main tracking-wider uppercase flex items-center gap-2"><Truck size={14}/> Dispatch</h1>
          <div className="flex items-center border border-border-subtle rounded-sm overflow-hidden">
            <button onClick={() => shiftDate(-1)} className="px-2 py-1 hover:bg-bg-card text-text-muted hover:text-text-main transition-colors"><ChevronLeft size={14}/></button>
            <div className="px-3 py-1 text-xs font-bold text-text-main border-x border-border-subtle min-w-[160px] text-center">{dayLabel}</div>
            <button onClick={() => shiftDate(1)} className="px-2 py-1 hover:bg-bg-card text-text-muted hover:text-text-main transition-colors"><ChevronRight size={14}/></button>
          </div>
          <button onClick={() => setSelectedDate(DEMO_TODAY)} className="text-[11px] border border-border-subtle px-2 py-1 rounded-sm text-text-muted hover:text-text-main hover:border-white/20 transition-colors">today</button>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-text-muted px-2 py-1 border border-border-subtle rounded-sm">
            <span className="text-text-muted">Day Rev</span>
            <span className="text-accent-green font-black">${totalRev.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 text-text-muted px-2 py-1 border border-border-subtle rounded-sm">
            <span className="text-text-muted">Drive</span>
            <span className="text-text-main font-bold">{(totalDriveMin / 60).toFixed(1)}h</span>
          </div>
          <button className="bg-bg-dark border border-border-subtle text-text-main px-3 py-1 rounded-sm hover:border-white/20 transition-colors flex items-center gap-1"><RefreshCw size={11}/> Refresh</button>
        </div>
      </div>

      <div className="flex-1 flex gap-2 min-h-0">

        {/* Per-truck day strip */}
        <div className="flex-1 bg-bg-panel border border-border-subtle rounded-sm flex flex-col min-w-0 overflow-hidden">
          {/* Hour ruler */}
          <div className="border-b border-border-subtle bg-bg-card pl-32 pr-3 py-1.5 grid grid-cols-12 text-[10px] text-text-muted font-mono shrink-0">
            {Array.from({ length: 12 }).map((_, i) => {
              const hr = 6 + i;
              const ampm = hr < 12 ? 'AM' : 'PM';
              const h12 = hr % 12 === 0 ? 12 : hr % 12;
              return <div key={hr} className="border-l border-border-subtle/50 pl-1">{h12}{ampm.toLowerCase()}</div>;
            })}
          </div>

          {/* Truck rows */}
          <div className="flex-1 overflow-y-auto">
            {techs.map((emp, idx) => {
              const colorKey = ['e1', 'e2', 'e3', 'e4'][idx] ?? 'e1';
              const colors = TRUCK_COLORS[colorKey];
              const truckJobs = dayJobs
                .filter(j => j.assignedTo === emp.id)
                .sort((a, b) => parseTimeMinutes(a.scheduledTime) - parseTimeMinutes(b.scheduledTime));
              const van = vans.find(v => v.assignedTo === emp.id);

              return (
                <div key={emp.id} className="flex border-b border-border-subtle h-20">
                  {/* Tech label */}
                  <div className="w-32 border-r border-border-subtle bg-bg-card px-3 py-2 flex flex-col justify-center shrink-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`w-2 h-2 rounded-full ${colors.dot}`}></span>
                      <span className="text-[11px] font-bold text-text-main truncate">{emp.name.split(' ')[0]}</span>
                    </div>
                    <div className="text-[9px] text-text-muted truncate">{van?.name ?? 'No truck'}</div>
                    <div className="text-[9px] text-text-muted">{truckJobs.length} {truckJobs.length === 1 ? 'job' : 'jobs'}</div>
                  </div>

                  {/* Day track */}
                  <div className="flex-1 relative bg-bg-dark min-w-0">
                    {/* Hour gridlines */}
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="absolute top-0 bottom-0 border-l border-border-subtle/30" style={{ left: `${(i / 12) * 100}%` }} />
                    ))}

                    {truckJobs.map(j => {
                      const customer = customers.find(c => c.id === j.customerId);
                      const isException = j.status === 'Exceptions';
                      const isDone = j.status === 'Serviced' || j.status === 'Payment Sent' || j.status === 'Payment Received';
                      const left = jobLeftPct(j.scheduledTime);
                      const width = jobWidthPct(j.estimatedTime);
                      return (
                        <button
                          key={j.id}
                          onClick={() => setSelectedJobId(j.id === selectedJobId ? null : j.id)}
                          className={`absolute top-1.5 bottom-1.5 ${colors.bg} border ${colors.border} ${selectedJobId === j.id ? 'ring-2 ring-white/40' : ''} rounded-sm px-2 py-1 text-left overflow-hidden hover:brightness-125 transition-all`}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${customer?.name} · ${j.title}`}
                        >
                          <div className="flex items-center gap-1 mb-0.5">
                            {isException && <AlertTriangle size={9} className="text-accent-red shrink-0" />}
                            {isDone && <span className="text-[8px] text-accent-green font-black">✓</span>}
                            <div className={`text-[10px] font-bold ${colors.text} truncate`}>{customer?.name}</div>
                          </div>
                          <div className="text-[9px] text-text-muted truncate">{formatTime(j.scheduledTime)} · {j.estimatedTime}m</div>
                        </button>
                      );
                    })}

                    {truckJobs.length === 0 && (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] text-text-muted italic">
                        No jobs scheduled
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar: Map + Unassigned Queue */}
        <div className="w-72 flex flex-col gap-2 shrink-0">
          <MapPanel
            dayJobs={dayJobs}
            customers={customers}
            employees={techs}
            onExpand={() => setIsMapExpanded(true)}
          />

          <div className="flex-1 bg-bg-panel border border-border-subtle rounded-sm flex flex-col min-h-0 overflow-hidden">
            <div className="p-2 border-b border-border-subtle bg-bg-card flex justify-between items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-accent-orange">Unassigned</span>
              <span className="bg-bg-dark text-xs px-2 py-0.5 rounded-sm border border-border-subtle">{unassignedJobs.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {unassignedJobs.length === 0 && (
                <div className="text-[11px] text-text-muted italic text-center py-6">All jobs assigned.</div>
              )}
              {unassignedJobs.map(job => {
                const customer = customers.find(c => c.id === job.customerId);
                return (
                  <div key={job.id} className="bg-bg-dark border-l-2 border-accent-orange p-2 text-xs cursor-pointer hover:bg-bg-card transition-colors rounded-sm">
                    <div className="font-bold text-text-main mb-0.5 truncate">{customer?.name}</div>
                    <div className="text-text-muted truncate mb-2">{job.title}</div>
                    <div className="flex justify-between items-center border-t border-border-subtle pt-2 mt-1">
                      <span className="flex items-center gap-1 text-text-muted text-[10px]"><Clock size={9} /> {job.estimatedTime}m</span>
                      <div className="flex gap-1 flex-wrap">
                        {techs.map((e, i) => {
                          const c = TRUCK_COLORS[['e1','e2','e3','e4'][i] ?? 'e1'];
                          return (
                            <button
                              key={e.id}
                              onClick={() => assignJob(job.id, e.id)}
                              className={`px-1.5 py-0.5 ${c.bg} ${c.text} border ${c.border} hover:brightness-125 transition-all rounded-sm text-[9px] font-black uppercase tracking-wider`}
                              title={`Assign to ${e.name}`}
                            >
                              {e.name.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Weather — deterministic mock based on date hash */
function WeatherStrip({ date }: { date: string }) {
  const hash = [...date].reduce((s, c) => s + c.charCodeAt(0), 0);
  const conditions = ['sunny', 'partly', 'cloudy', 'rain'] as const;
  const today = conditions[hash % conditions.length];
  const tempHigh = 58 + (hash % 25);
  const tempLow  = tempHigh - 12 - (hash % 6);
  const wind = 4 + (hash % 14);
  const precip = today === 'rain' ? 65 + (hash % 25) : today === 'cloudy' ? 15 : today === 'partly' ? 5 : 0;

  const Icon = today === 'rain' ? CloudRain : today === 'cloudy' ? Cloud : today === 'partly' ? Cloud : Sun;
  const iconColor = today === 'rain' ? 'text-accent-blue' : today === 'sunny' ? 'text-accent-amber' : 'text-text-muted';

  const advisory =
    today === 'rain' ? { msg: 'Heavy precipitation expected — outdoor jobs at risk.', tone: 'text-accent-red border-accent-red/30 bg-accent-red/5' } :
    wind >= 14      ? { msg: `High wind (${wind}mph) — boom-lift work not advised.`, tone: 'text-accent-amber border-accent-amber/30 bg-accent-amber/5' } :
    null;

  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm px-3 py-2 flex items-center gap-4 shrink-0">
      <div className="flex items-center gap-2">
        <Icon size={20} className={iconColor} />
        <div>
          <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold">Forecast</div>
          <div className="text-xs font-bold text-text-main capitalize">{today === 'partly' ? 'Partly cloudy' : today}</div>
        </div>
      </div>
      <div className="flex items-center gap-3 text-[11px] text-text-muted">
        <span><span className="text-text-main font-bold">{tempHigh}°</span> / {tempLow}°</span>
        <span className="flex items-center gap-1"><Wind size={10}/> {wind}mph</span>
        <span className="flex items-center gap-1"><Droplet size={10}/> {precip}%</span>
      </div>
      {advisory && (
        <div className={`ml-auto text-[10px] font-bold uppercase tracking-wider border px-2 py-1 rounded-sm flex items-center gap-1.5 ${advisory.tone}`}>
          <AlertTriangle size={11}/> {advisory.msg}
        </div>
      )}
    </div>
  );
}

/* Map placeholder — CSS-only diagram, no Google Maps key needed */
function MapPanel({
  dayJobs, customers, employees, onExpand,
}: {
  dayJobs: Job[]; customers: any[]; employees: any[]; onExpand: () => void;
}) {
  const assignedJobs = dayJobs.filter(j => j.assignedTo);
  return (
    <div className="h-56 bg-bg-panel border border-border-subtle rounded-sm relative overflow-hidden group shrink-0">
      <FakeMap jobs={assignedJobs} customers={customers} employees={employees} compact />
      <div className="absolute top-2 left-2 bg-bg-dark/80 border border-border-subtle backdrop-blur-sm px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-sm flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 bg-accent-green rounded-full animate-pulse"></span>
        Live Routing
      </div>
      <button
        onClick={onExpand}
        className="absolute top-2 right-2 bg-bg-dark/80 border border-border-subtle backdrop-blur-sm p-1.5 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Maximize2 size={12} />
      </button>
    </div>
  );
}

function ExpandedMap({
  onClose, dayJobs, customers, employees,
}: {
  onClose: () => void; dayJobs: Job[]; customers: any[]; employees: any[];
}) {
  return (
    <div className="absolute inset-0 z-50 bg-bg-dark flex flex-col">
      <div className="p-2 border-b border-border-subtle flex justify-between items-center bg-bg-panel shrink-0">
        <h2 className="text-sm font-bold text-text-main uppercase tracking-wider flex items-center gap-2"><MapPin size={14}/> Live Route Map</h2>
        <button onClick={onClose} className="bg-bg-dark border border-border-subtle p-1 hover:border-white/30 transition-colors rounded-sm">
          <Minimize2 size={16} />
        </button>
      </div>
      <div className="flex-1 relative">
        <FakeMap jobs={dayJobs.filter(j => j.assignedTo)} customers={customers} employees={employees} />
      </div>
    </div>
  );
}

/* Decorative grid + jittered pins; deterministic positions from job id hash */
function FakeMap({ jobs, customers, employees, compact = false }: { jobs: Job[]; customers: any[]; employees: any[]; compact?: boolean }) {
  return (
    <div className="absolute inset-0 bg-[linear-gradient(180deg,#141417,#0d0d0f)]">
      {/* Grid */}
      <svg className="absolute inset-0 w-full h-full opacity-30" preserveAspectRatio="none">
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#2a2a30" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>

      {/* "Roads" */}
      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <line x1="10%" y1="20%" x2="90%" y2="35%" stroke="#2a2a30" strokeWidth="2" />
        <line x1="20%" y1="80%" x2="85%" y2="60%" stroke="#2a2a30" strokeWidth="2" />
        <line x1="50%" y1="10%" x2="55%" y2="95%" stroke="#2a2a30" strokeWidth="2" />
        <line x1="5%" y1="50%" x2="95%" y2="55%" stroke="#2a2a30" strokeWidth="1.5" />
      </svg>

      {/* Pins */}
      {jobs.map((j) => {
        const empIdx = employees.findIndex(e => e.id === j.assignedTo);
        const colorVar = empIdx >= 0 ? `var(--color-truck${empIdx + 1})` : 'var(--color-accent-orange)';
        const hash = [...j.id].reduce((s, c) => s + c.charCodeAt(0), 0);
        const left = 8 + (hash * 7) % 80;
        const top  = 12 + (hash * 13) % 70;
        const customer = customers.find(c => c.id === j.customerId);
        return (
          <div
            key={j.id}
            className="absolute"
            style={{ left: `${left}%`, top: `${top}%`, transform: 'translate(-50%, -100%)' }}
          >
            <MapPin size={compact ? 22 : 32} style={{ color: colorVar }} fill="currentColor" />
            {!compact && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-0.5 bg-bg-dark/90 border border-border-subtle backdrop-blur-sm px-1.5 py-0.5 rounded-sm text-[9px] font-bold whitespace-nowrap">
                {customer?.name}
              </div>
            )}
          </div>
        );
      })}

      {/* Legend (only for expanded) */}
      {!compact && (
        <div className="absolute bottom-4 left-4 bg-bg-dark/90 p-3 border border-border-subtle rounded-sm backdrop-blur-sm">
          <div className="text-[10px] font-bold uppercase tracking-wider mb-2 text-text-muted">Legend</div>
          <div className="flex flex-col gap-1.5 text-xs font-medium">
            {employees.map((e, idx) => (
              <span key={e.id} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: `var(--color-truck${idx + 1})` }}></div>
                {e.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
