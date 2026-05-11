import { useState } from 'react';
import {
  DollarSign,
  Clock,
  CheckCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  MapPin,
  Users,
  Briefcase,
  Calendar,
  User
} from 'lucide-react';
import { useApp } from '../store/AppStore';
import KanbanBoard from '../components/KanbanBoard';
import { DEMO_TODAY, formatDemoToday, formatTime, parseTimeMinutes } from '../constants';

const TRUCK_COLORS: Record<string, { bar: string; badge: string; dot: string }> = {
  e1: { bar: 'bg-truck1', badge: 'bg-truck1/15 text-truck1 border-truck1/30', dot: 'bg-truck1' },
  e2: { bar: 'bg-truck2', badge: 'bg-truck2/15 text-truck2 border-truck2/30', dot: 'bg-truck2' },
  e3: { bar: 'bg-truck3', badge: 'bg-truck3/15 text-truck3 border-truck3/30', dot: 'bg-truck3' },
  e4: { bar: 'bg-truck4', badge: 'bg-truck4/15 text-truck4 border-truck4/30', dot: 'bg-truck4' },
};

export default function AdminHub() {
  const { customers, jobs, employees } = useApp();
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pipeline' | 'team'>('pipeline');

  // Derive top-of-page KPIs from live data, not the static metrics object.
  const completedAll = jobs.filter(j => j.status === 'Serviced' || j.status === 'Payment Sent' || j.status === 'Payment Received');
  const totalTechHours = (completedAll.reduce((s, j) => s + (j.actualTime ?? j.estimatedTime), 0) / 60).toFixed(1);
  const totalDriveTime = (completedAll.reduce((s, j) => s + (j.actualDriveTime ?? j.estimatedDriveTime), 0) / 60).toFixed(1);
  const billedVsActual = completedAll.length > 0
    ? Math.round(completedAll.reduce((s, j) => s + (j.estimatedTime / Math.max(1, j.actualTime ?? j.estimatedTime)), 0) / completedAll.length * 100)
    : 100;
  const exceptionsCount = jobs.filter(j => j.status === 'Exceptions').length;
  const qcPassRate = jobs.length > 0 ? Math.round(((jobs.length - exceptionsCount) / jobs.length) * 100) : 100;
  const upsellCount = jobs.filter(j => j.tags?.includes('upsell')).length;

  const todaysJobs = jobs
    .filter(j => j.assignedTo && j.date === DEMO_TODAY)
    .sort((a, b) => parseTimeMinutes(a.scheduledTime) - parseTimeMinutes(b.scheduledTime));

  const truckJobCounts = employees.reduce<Record<string, number>>((acc, e) => {
    acc[e.id] = todaysJobs.filter(j => j.assignedTo === e.id).length;
    return acc;
  }, {});

  const totalRevToday = todaysJobs.reduce((s, j) => s + j.price, 0);
  const totalHrsToday = todaysJobs.reduce((s, j) => s + (j.estimatedTime || 0), 0);
  const completedToday = todaysJobs.filter(j => j.status === 'Serviced' || j.status === 'Payment Sent' || j.status === 'Payment Received').length;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] space-y-3">
      {/* Tab Bar */}
      <div className="flex gap-2 shrink-0">
        <TabBtn active={activeTab === 'pipeline'} onClick={() => setActiveTab('pipeline')} icon={<Briefcase size={13}/>} label="Operations Pipeline" />
        <TabBtn active={activeTab === 'team'} onClick={() => setActiveTab('team')} icon={<Users size={13}/>} label="Team Overview" />
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-5 gap-2 shrink-0">
        <MetricCard title="Tech Hours" value={`${totalTechHours}h`} icon={<Clock size={16}/>} sub="Completed" accent="text-text-main" />
        <MetricCard title="Drive Time" value={`${totalDriveTime}h`} icon={<MapPin size={16}/>} sub="Completed" accent="text-accent-amber" />
        <MetricCard title="Billed / Actual" value={`${billedVsActual}%`} icon={<TrendingUp size={16}/>} sub="Efficiency" accent="text-accent-green" />
        <MetricCard title="Upsells" value={`${upsellCount}`} icon={<DollarSign size={16}/>} sub="Tagged" accent="text-text-main" />
        <MetricCard title="QC Pass Rate" value={`${qcPassRate}%`} icon={<CheckCircle size={16}/>} sub="All Jobs" accent="text-accent-green" />
      </div>

      {activeTab === 'pipeline' ? (
        <div className="flex-1 flex gap-3 min-h-0">

          {/* Kanban - 70% */}
          <div className="flex flex-col bg-bg-panel border border-border-subtle rounded-sm overflow-hidden" style={{width:'68%'}}>
            <div className="px-3 py-2 border-b border-border-subtle flex items-center justify-between bg-bg-card shrink-0">
              <h2 className="text-xs font-bold tracking-widest text-text-main uppercase">Service Pipeline</h2>
              <div className="flex gap-2">
                <button className="text-[11px] bg-bg-dark border border-border-subtle px-3 py-1 hover:border-white/20 transition-colors rounded-sm text-text-muted">Filter</button>
                <button className="text-[11px] bg-white text-bg-dark px-3 py-1 font-bold rounded-sm hover:bg-white/90 transition-colors">+ New Job</button>
              </div>
            </div>
            <div className="flex-1 p-2 overflow-hidden bg-bg-dark">
              <KanbanBoard />
            </div>
          </div>

          {/* Today's Schedule Timeline - 30% */}
          <div className="flex flex-col bg-bg-panel border border-border-subtle rounded-sm overflow-hidden" style={{width:'32%'}}>
            <div className="px-3 py-2 border-b border-border-subtle bg-bg-card shrink-0">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-bold tracking-widest text-text-main uppercase flex items-center gap-2">
                  <Calendar size={13}/> Today's Schedule
                </h2>
                <span className="text-[10px] text-text-muted font-mono">{formatDemoToday()}</span>
              </div>
              {/* KPI strip — one chip per active tech for the day */}
              <div className="flex gap-3 text-[10px] flex-wrap">
                {employees.filter(e => truckJobCounts[e.id] > 0).map((e, idx) => {
                  const dotClass = ['bg-truck1', 'bg-truck2', 'bg-truck3', 'bg-truck4'][idx % 4];
                  return (
                    <div key={e.id} className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${dotClass} inline-block`}></span>
                      <span className="text-text-muted">{e.name.split(' ')[0]} — <span className="text-text-main font-bold">{truckJobCounts[e.id]} {truckJobCounts[e.id] === 1 ? 'job' : 'jobs'}</span></span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Day KPIs */}
            <div className="grid grid-cols-3 border-b border-border-subtle shrink-0">
              <div className="px-3 py-2 border-r border-border-subtle text-center">
                <div className="text-[10px] text-text-muted uppercase tracking-wider">Revenue</div>
                <div className="text-sm font-black text-accent-green">${totalRevToday.toLocaleString()}</div>
              </div>
              <div className="px-3 py-2 border-r border-border-subtle text-center">
                <div className="text-[10px] text-text-muted uppercase tracking-wider">Est. Hours</div>
                <div className="text-sm font-black text-text-main">{(totalHrsToday / 60).toFixed(1)}h</div>
              </div>
              <div className="px-3 py-2 text-center">
                <div className="text-[10px] text-text-muted uppercase tracking-wider">Done</div>
                <div className="text-sm font-black text-text-main">{completedToday}/{todaysJobs.length}</div>
              </div>
            </div>

            {/* Timeline */}
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {todaysJobs.map((job, idx) => {
                const customer = customers.find(c => c.id === job.customerId);
                const emp = employees.find(e => e.id === job.assignedTo);
                const colors = TRUCK_COLORS[job.assignedTo || ''] || TRUCK_COLORS['e1'];
                const time = formatTime(job.scheduledTime);
                const isExpanded = expandedJob === job.id;
                const isDone = job.status === 'Serviced' || job.status === 'Payment Sent' || job.status === 'Payment Received';
                const isException = job.status === 'Exceptions';
                const isLast = idx === todaysJobs.length - 1;

                // Gap between this job ending and the next job starting
                const nextJob = todaysJobs[idx + 1];
                const thisEnd = parseTimeMinutes(job.scheduledTime) + (job.estimatedTime || 60);
                const nextStart = nextJob ? parseTimeMinutes(nextJob.scheduledTime) : null;
                const gapMins = nextStart !== null ? nextStart - thisEnd : 0;

                return (
                  <div key={job.id}>
                    <div className="relative">
                      {/* Timeline connector — extends down into gap spacer if there is one */}
                      {!isLast && (
                        <div
                          className={`absolute left-[21px] top-7 w-px ${colors.bar} opacity-20`}
                          style={{ bottom: gapMins > 20 ? '-100%' : 0 }}
                        />
                      )}

                      <div
                        className={`flex gap-3 cursor-pointer group rounded-sm px-2 py-2 transition-colors hover:bg-bg-card ${isExpanded ? 'bg-bg-card' : ''}`}
                        onClick={() => setExpandedJob(isExpanded ? null : job.id)}
                      >
                        {/* Dot */}
                        <div className="flex flex-col items-center shrink-0 pt-0.5">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isDone ? 'bg-accent-green/20 border-accent-green' :
                            isException ? 'bg-accent-red/20 border-accent-red' :
                            `bg-bg-dark border-2`
                          }`}
                          style={!isDone && !isException ? {borderColor: `var(--color-${colors.dot.replace('bg-','')})`, backgroundColor: `color-mix(in srgb, var(--color-${colors.dot.replace('bg-','')}) 15%, transparent)`} : {}}
                          >
                            {isDone && <CheckCircle size={10} className="text-accent-green" />}
                            {isException && <AlertTriangle size={10} className="text-accent-red" />}
                          </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-text-main truncate leading-tight">{customer?.name}</div>
                              <div className="text-[10px] text-text-muted truncate">{job.title}</div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span className="text-[10px] font-mono text-text-muted">{time}</span>
                              {isExpanded ? <ChevronUp size={10} className="text-text-muted" /> : <ChevronDown size={10} className="text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />}
                            </div>
                          </div>

                          {/* Inline badges */}
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span className={`text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-sm border ${colors.badge}`}>
                              {emp?.name?.split(' ')[0] || '—'}
                            </span>
                            <span className="text-[9px] text-text-muted font-mono">${job.price}</span>
                            <span className="text-[9px] text-text-muted">{job.estimatedTime}m</span>
                            {job.type === 'Time-Sensitive' && (
                              <span className="text-[9px] text-accent-amber font-bold">⚡</span>
                            )}
                          </div>

                          {/* Expanded detail */}
                          {isExpanded && (
                            <div className="mt-2.5 pt-2.5 border-t border-border-subtle space-y-2 text-[10px]">
                              <div className="flex gap-2">
                                <MapPin size={10} className="text-text-muted shrink-0 mt-0.5" />
                                <span className="text-text-main">{customer?.address}</span>
                              </div>
                              <div className="flex gap-2">
                                <User size={10} className="text-text-muted shrink-0 mt-0.5" />
                                <span className="text-text-main">{customer?.contactName} · {customer?.phone}</span>
                              </div>
                              {job.notes && (
                                <div className="text-text-muted italic">{job.notes}</div>
                              )}
                              {customer?.requiresCallback && (
                                <div className="flex items-center gap-1 text-accent-red font-bold">
                                  <AlertTriangle size={10} /> Callback required
                                </div>
                              )}
                              <div className="flex gap-2 mt-2 pt-2 border-t border-border-subtle">
                                <button className="flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider border border-border-subtle rounded-sm hover:border-white/30 transition-colors text-text-muted hover:text-text-main">
                                  View Job
                                </button>
                                <button className="flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider border border-border-subtle rounded-sm hover:border-white/30 transition-colors text-text-muted hover:text-text-main">
                                  Send ETA
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Gap spacer between jobs */}
                    {!isLast && gapMins > 20 && (
                      <div className="flex items-center gap-2 pl-[10px] py-2">
                        <div className={`w-px self-stretch ${colors.bar} opacity-10 mx-[10px]`} />
                        <div className="flex items-center gap-1.5 text-[9px] text-text-muted border border-dashed border-border-subtle rounded-sm px-2 py-1">
                          <Clock size={9} />
                          {gapMins >= 60
                            ? `${Math.floor(gapMins / 60)}h ${gapMins % 60 > 0 ? `${gapMins % 60}m ` : ''}gap`
                            : `${gapMins}m gap`}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      ) : (
        <div className="flex-1 overflow-y-auto bg-bg-panel border border-border-subtle rounded-sm p-4">
          <h2 className="text-xs font-bold tracking-widest text-text-main uppercase mb-4">Technician Performance</h2>
          <div className="grid gap-3">
            {employees.map(emp => {
              const empJobs = jobs.filter(j => j.assignedTo === emp.id);
              const completed = empJobs.filter(j => j.status === 'Serviced' || j.status === 'Payment Sent' || j.status === 'Payment Received');
              const daysWorked = new Set(completed.map(j => j.date)).size;
              const revenue = completed.reduce((s, j) => s + j.price, 0);
              const exceptions = empJobs.filter(j => j.status === 'Exceptions').length;
              const callbacks = empJobs.filter(j => j.communications.some(c => c.direction === 'inbound' && /reschedule|callback/i.test(c.content))).length;
              const qcPass = empJobs.length > 0 ? Math.round(((empJobs.length - exceptions - callbacks) / empJobs.length) * 100) : 100;
              return (
                <div key={emp.id} className="bg-bg-dark border border-border-subtle rounded-sm p-4 flex items-center justify-between hover:border-border-focus transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center font-bold text-text-main text-sm">
                      {emp.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-text-main text-sm">{emp.name}</h3>
                      <p className="text-[10px] text-text-muted uppercase tracking-wider">{emp.role}</p>
                    </div>
                  </div>
                  <div className="flex gap-8">
                    <Stat label="Jobs" value={String(empJobs.length)} />
                    <Stat label="Done" value={String(completed.length)} color="text-accent-green" />
                    <Stat label="Days Worked" value={String(daysWorked)} />
                    <Stat label="Revenue" value={`$${revenue.toLocaleString()}`} color="text-accent-green" />
                    <Stat label="QC Pass" value={`${qcPass}%`} color={qcPass >= 95 ? 'text-accent-green' : 'text-accent-amber'} />
                  </div>
                  <button className="bg-bg-panel border border-border-subtle hover:border-white/20 px-3 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider text-text-main transition-colors">
                    View Details
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-[11px] font-bold uppercase tracking-widest rounded-sm transition-colors flex items-center gap-2 ${
        active
          ? 'bg-white/10 text-white border border-white/20'
          : 'bg-bg-panel border border-border-subtle text-text-muted hover:text-text-main'
      }`}
    >
      {icon}{label}
    </button>
  );
}

function MetricCard({ title, value, icon, sub, accent }: any) {
  return (
    <div className="bg-bg-panel border border-border-subtle p-3 rounded-sm hover:border-border-focus transition-colors">
      <div className="flex justify-between items-start mb-2">
        <span className="text-[10px] text-text-muted uppercase tracking-widest font-bold">{title}</span>
        <div className={`${accent} opacity-60`}>{icon}</div>
      </div>
      <div className="flex items-end justify-between">
        <span className={`text-xl font-black tracking-tight ${accent}`}>{value}</span>
        <span className="text-[10px] text-text-muted uppercase font-mono tracking-widest">{sub}</span>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, color }: any) {
  return (
    <div className="text-center">
      <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-sm font-bold ${color || 'text-text-main'}`}>{value}<span className="text-[10px] text-text-muted font-normal">{sub}</span></div>
    </div>
  );
}
