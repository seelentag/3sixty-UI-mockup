import React, { useState, useMemo } from 'react';
import {
  Users, Search, AlertTriangle, FileText,
  DollarSign, Briefcase, CheckCircle, Eye,
  MessageSquare, Send, Mail, Calculator,
  ChevronRight, Phone, Activity, LayoutDashboard,
  Clock, RefreshCw, MapPin,
} from 'lucide-react';
import { useApp } from '../store/AppStore';
import { useNavigate } from 'react-router-dom';
import type { Customer, Job, Contract, Invoice } from '../types';
import { statusLabel, statusClass } from '../statusLabels';

// ─── Pipeline column definitions ──────────────────────────────────────────────
const FIRST_TIME_COLUMNS = [
  { id: 'lead',      title: 'New Lead',   color: 'text-accent-purple border-b-accent-purple' },
  { id: 'contacted', title: 'Contacted',  color: 'text-white border-b-white' },
  { id: 'quote',     title: 'Quote Sent', color: 'text-accent-amber border-b-accent-amber' },
  { id: 'won',       title: 'Won',        color: 'text-accent-green border-b-accent-green' },
];

const CONTRACTS_COLUMNS = [
  { id: 'needs_renewal', title: 'Needs Renewal',  color: 'text-accent-amber border-b-accent-amber' },
  { id: 'negotiating',   title: 'In Negotiation', color: 'text-white border-b-white' },
  { id: 'active',        title: 'Active',         color: 'text-accent-green border-b-accent-green' },
];

const CASES_COLUMNS = [
  { id: 'new',          title: 'New Issue',     color: 'text-accent-red border-b-accent-red' },
  { id: 'investigating',title: 'Investigating', color: 'text-accent-amber border-b-accent-amber' },
  { id: 'resolved',     title: 'Resolved',      color: 'text-accent-green border-b-accent-green' },
];

// ─── Lifecycle stages ─────────────────────────────────────────────────────────
type LifecycleStage = 'lead' | 'active' | 'contract' | 'at-risk' | 'dormant';

const LIFECYCLE_META: Record<LifecycleStage, { label: string; color: string }> = {
  lead:      { label: 'Lead',     color: 'text-accent-purple bg-accent-purple/10 border-accent-purple/30' },
  active:    { label: 'Active',   color: 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30' },
  contract:  { label: 'Contract', color: 'text-accent-green bg-accent-green/10 border-accent-green/30' },
  'at-risk': { label: 'At Risk',  color: 'text-accent-red bg-accent-red/10 border-accent-red/30' },
  dormant:   { label: 'Dormant',  color: 'text-text-muted bg-bg-dark border-border-subtle' },
};

function getLifecycle(c: Customer, jobs: Job[], contracts: Contract[], invoices: Invoice[]): LifecycleStage {
  const hasOverdue = invoices.some(i => i.customerId === c.id && i.status === 'Overdue');
  if (c.requiresCallback || hasOverdue) return 'at-risk';
  if (contracts.some(k => k.customerId === c.id && k.status === 'Active')) return 'contract';
  const custJobs = jobs.filter(j => j.customerId === c.id);
  if (custJobs.length === 0) return 'lead';
  if (c.lastServiceDate) {
    const months = (Date.now() - new Date(c.lastServiceDate).getTime()) / (1000 * 60 * 60 * 24 * 30);
    if (months > 12) return 'dormant';
  }
  return 'active';
}

type TableType = 'overview' | 'pipelines' | 'customers' | 'jobs' | 'contracts' | 'invoices' | 'campaigns';
type CustomerSegment = LifecycleStage | 'all';

const SEGMENTS: { id: CustomerSegment; label: string }[] = [
  { id: 'all',      label: 'All' },
  { id: 'lead',     label: 'Leads' },
  { id: 'active',   label: 'Active' },
  { id: 'contract', label: 'Contract' },
  { id: 'at-risk',  label: 'At-Risk' },
  { id: 'dormant',  label: 'Dormant' },
];

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`;
const fmtMoneyShort = (n: number) => n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`;

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = diff / 60000;
  if (mins < 1) return 'just now';
  if (mins < 60) return `${Math.round(mins)}m ago`;
  const hrs = mins / 60;
  if (hrs < 24) return `${Math.round(hrs)}h ago`;
  const days = hrs / 24;
  if (days < 30) return `${Math.round(days)}d ago`;
  const months = days / 30;
  if (months < 12) return `${Math.round(months)}mo ago`;
  return `${Math.round(months / 12)}y ago`;
}

const invoiceColor = (s: string) =>
  s === 'Paid'    ? 'text-accent-green bg-accent-green/10 border-accent-green/30'
  : s === 'Overdue' ? 'text-accent-red bg-accent-red/10 border-accent-red/30'
  : s === 'Sent'    ? 'text-accent-amber bg-accent-amber/10 border-accent-amber/30'
  : 'text-text-muted bg-bg-dark border-border-subtle';

// ─── Root view ────────────────────────────────────────────────────────────────
export default function CrmView({ onJobSelect }: { onJobSelect: (jobId: string) => void }) {
  const navigate = useNavigate();
  const [activeTable, setActiveTable] = useState<TableType>('overview');
  const [segment, setSegment] = useState<CustomerSegment>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewJob, setPreviewJob] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<string>('all');
  const [contractStatusFilter, setContractStatusFilter] = useState<string>('all');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>('all');

  const { customers, jobs, contracts, invoices } = useApp();
  const contractedCustomerIds = useMemo(
    () => new Set(contracts.filter(c => c.status === 'Active').map(c => c.customerId)),
    [contracts]
  );

  // Categorize jobs into pipelines
  const firstTimeJobs = jobs
    .filter(j => !contractedCustomerIds.has(j.customerId) && (j.status === 'Lead' || j.status === 'Quote' || j.status === 'Approved'))
    .map(j => ({ ...j, pipelineStatus: j.status === 'Lead' ? 'lead' : j.status === 'Quote' ? 'quote' : 'won' }));
  const contractJobs = jobs
    .filter(j => contractedCustomerIds.has(j.customerId))
    .map(j => ({ ...j, pipelineStatus: j.status === 'Scheduled' || j.status === 'Serviced' ? 'active' : 'needs_renewal' }));
  const caseJobs = jobs
    .filter(j => j.status === 'Exceptions' || j.hasProblem)
    .map(j => ({ ...j, pipelineStatus: j.status === 'Exceptions' ? 'new' : 'investigating' }));

  // Lifecycle stages computed once per data change
  const stageById = useMemo(() => {
    const m = new Map<string, LifecycleStage>();
    customers.forEach(c => m.set(c.id, getLifecycle(c, jobs, contracts, invoices)));
    return m;
  }, [customers, jobs, contracts, invoices]);

  const lc = (id: string): LifecycleStage => stageById.get(id) ?? 'active';

  const segmentCounts = useMemo(() => {
    const counts: Record<CustomerSegment, number> = { all: customers.length, lead: 0, active: 0, contract: 0, 'at-risk': 0, dormant: 0 };
    customers.forEach(c => { counts[lc(c.id)]++; });
    return counts;
  }, [customers, stageById]);

  // Filtered records
  const q = search.toLowerCase();
  const filteredCustomers = customers.filter(c => {
    if (segment !== 'all' && lc(c.id) !== segment) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.phone.includes(search) && !(c.contactName ?? '').toLowerCase().includes(q)) return false;
    return true;
  });
  const filteredJobs = jobs.filter(j => {
    if (jobStatusFilter !== 'all' && j.status !== jobStatusFilter) return false;
    if (q && !j.title.toLowerCase().includes(q)) return false;
    return true;
  });
  const filteredContracts = contracts.filter(c => {
    if (contractStatusFilter !== 'all' && c.status !== contractStatusFilter) return false;
    if (q && !c.title.toLowerCase().includes(q)) return false;
    return true;
  });
  const filteredInvoices = invoices.filter(i => {
    if (invoiceStatusFilter !== 'all' && i.status !== invoiceStatusFilter) return false;
    return true;
  });

  const selectedCustomer = customers.find(c => c.id === selectedId);
  const selectedJob       = jobs.find(j => j.id === selectedId);
  const selectedContract  = contracts.find(c => c.id === selectedId);
  const selectedInvoice   = invoices.find(i => i.id === selectedId);

  const handleTableSwitch = (t: TableType, presetId?: string) => {
    setActiveTable(t);
    setSearch('');
    if (presetId) { setSelectedId(presetId); return; }
    if (t === 'customers') setSelectedId(filteredCustomers[0]?.id ?? customers[0]?.id ?? null);
    else if (t === 'jobs') setSelectedId(jobs[0]?.id ?? null);
    else if (t === 'contracts') setSelectedId(contracts[0]?.id ?? null);
    else if (t === 'invoices') setSelectedId(invoices[0]?.id ?? null);
    else setSelectedId(null);
  };

  const showRecordList = activeTable === 'customers' || activeTable === 'jobs' || activeTable === 'contracts' || activeTable === 'invoices';

  return (
    <div className="flex h-[calc(100vh-3.5rem)] gap-0 relative">
      {/* Far-left nav */}
      <div className="w-44 bg-bg-panel border-r border-border-subtle flex flex-col py-2 shrink-0 overflow-y-auto">
        <NavSection label="Insights">
          <NavBtn active={activeTable === 'overview'}  onClick={() => handleTableSwitch('overview')}  icon={<LayoutDashboard size={13}/>} label="Overview" />
          <NavBtn active={activeTable === 'pipelines'} onClick={() => handleTableSwitch('pipelines')} icon={<Briefcase size={13}/>}       label="Pipelines" />
        </NavSection>
        <NavSection label="Records">
          <NavBtn active={activeTable === 'customers'} onClick={() => handleTableSwitch('customers')} icon={<Users size={13}/>}       label="Customers" />
          {activeTable === 'customers' && (
            <div className="ml-4 mb-1 border-l border-border-subtle/60 pl-1">
              {SEGMENTS.map(s => (
                <button
                  key={s.id}
                  onClick={() => setSegment(s.id)}
                  className={`w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors text-left ${
                    segment === s.id ? 'text-white' : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  <span>{s.label}</span>
                  <span className={`text-[9px] px-1 rounded-sm ${segment === s.id ? 'bg-white/10 text-white' : 'bg-bg-dark text-text-muted'}`}>
                    {segmentCounts[s.id]}
                  </span>
                </button>
              ))}
            </div>
          )}
          <NavBtn active={activeTable === 'jobs'}      onClick={() => handleTableSwitch('jobs')}      icon={<CheckCircle size={13}/>} label="All Jobs" />
          <NavBtn active={activeTable === 'contracts'} onClick={() => handleTableSwitch('contracts')} icon={<FileText size={13}/>}    label="Contracts" />
          <NavBtn active={activeTable === 'invoices'}  onClick={() => handleTableSwitch('invoices')}  icon={<DollarSign size={13}/>}  label="Invoices" />
        </NavSection>
        <NavSection label="Marketing">
          <NavBtn active={activeTable === 'campaigns'} onClick={() => handleTableSwitch('campaigns')} icon={<MessageSquare size={13}/>} label="Campaigns" />
        </NavSection>
      </div>

      {/* Record list */}
      {showRecordList && (
        <div className="w-64 flex flex-col border-r border-border-subtle shrink-0 bg-bg-panel">
          <div className="p-3 border-b border-border-subtle bg-bg-card space-y-2">
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-2.5 text-text-muted" />
              <input
                type="text"
                placeholder={`Search ${activeTable}…`}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full bg-bg-dark border border-border-subtle rounded-sm pl-8 pr-3 py-2 text-xs text-text-main focus:border-white/30 focus:outline-none"
              />
            </div>
            {activeTable === 'jobs' && (
              <FilterChips value={jobStatusFilter} onChange={setJobStatusFilter} options={[
                ['all','All'],['Lead','Leads'],['Quote','Quotes'],['Approved','Approved'],['Scheduled','Scheduled'],['Serviced','Serviced'],['Exceptions','On Hold'],
              ]}/>
            )}
            {activeTable === 'contracts' && (
              <FilterChips value={contractStatusFilter} onChange={setContractStatusFilter} options={[
                ['all','All'],['Active','Active'],['Inactive','Inactive'],['Expired','Expired'],
              ]}/>
            )}
            {activeTable === 'invoices' && (
              <FilterChips value={invoiceStatusFilter} onChange={setInvoiceStatusFilter} options={[
                ['all','All'],['Draft','Draft'],['Sent','Sent'],['Paid','Paid'],['Overdue','Overdue'],
              ]}/>
            )}
          </div>

          <div className="px-4 py-1.5 border-b border-border-subtle bg-bg-card/50 text-[9px] font-bold text-text-muted uppercase tracking-widest">
            {activeTable === 'customers' && `${filteredCustomers.length} ${segment === 'all' ? 'customers' : (SEGMENTS.find(s => s.id === segment)?.label.toLowerCase() ?? '')}`}
            {activeTable === 'jobs' && `${filteredJobs.length} jobs`}
            {activeTable === 'contracts' && `${filteredContracts.length} contracts`}
            {activeTable === 'invoices' && `${filteredInvoices.length} invoices · ${fmtMoneyShort(filteredInvoices.reduce((s,i)=>s+i.amount,0))}`}
          </div>

          <div className="flex-1 overflow-y-auto">
            {activeTable === 'customers' && filteredCustomers.map(c => {
              const stage = lc(c.id);
              return (
                <RecordRow
                  key={c.id} selected={selectedId === c.id}
                  onClick={() => setSelectedId(c.id)}
                  title={c.name}
                  sub={c.contactName !== c.name ? `${c.contactName} · ${c.phone}` : c.phone}
                  badge={<Badge label={LIFECYCLE_META[stage].label} color={LIFECYCLE_META[stage].color} />}
                  flag={c.requiresCallback ? <AlertTriangle size={10} className="text-accent-red shrink-0" /> : null}
                />
              );
            })}
            {activeTable === 'jobs' && filteredJobs.map(j => (
              <RecordRow
                key={j.id} selected={selectedId === j.id}
                onClick={() => setSelectedId(j.id)}
                title={j.title}
                sub={`${j.date ?? '—'} · ${fmtMoney(j.price)}`}
                badge={<Badge label={statusLabel(j.status)} color={statusColor(j.status)} />}
              />
            ))}
            {activeTable === 'contracts' && filteredContracts.map(c => (
              <RecordRow
                key={c.id} selected={selectedId === c.id}
                onClick={() => setSelectedId(c.id)}
                title={c.title}
                sub={`${c.frequency} · ${fmtMoney(c.value)}/yr`}
                badge={<Badge label={c.status} color={c.status === 'Active' ? 'text-accent-green bg-accent-green/10 border-accent-green/30' : 'text-text-muted bg-bg-dark border-border-subtle'} />}
              />
            ))}
            {activeTable === 'invoices' && filteredInvoices.map(i => (
              <RecordRow
                key={i.id} selected={selectedId === i.id}
                onClick={() => setSelectedId(i.id)}
                title={`INV-${i.id.toUpperCase()}`}
                sub={`${fmtMoney(i.amount)} · due ${i.dueDate}`}
                badge={<Badge label={i.status} color={invoiceColor(i.status)} />}
              />
            ))}
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-y-auto bg-bg-dark">
        {activeTable === 'overview' && (
          <OverviewView onNavigate={(t, id) => handleTableSwitch(t, id)} />
        )}

        {activeTable === 'pipelines' && (
          <div className="p-4 space-y-4">
            <Pipeline title="First-Time Customer Journey" columns={FIRST_TIME_COLUMNS} jobs={firstTimeJobs} onCardClick={setPreviewJob} />
            <Pipeline title="Contract Renewals"           columns={CONTRACTS_COLUMNS} jobs={contractJobs}   onCardClick={setPreviewJob} />
            <Pipeline title="Cases & Problems"            columns={CASES_COLUMNS}     jobs={caseJobs}       onCardClick={setPreviewJob} />
          </div>
        )}

        {activeTable === 'customers' && selectedCustomer && (
          <CustomerDetail
            customer={selectedCustomer}
            stage={lc(selectedCustomer.id)}
            jobs={jobs}
            contracts={contracts}
            invoices={invoices}
            onJobSelect={onJobSelect}
          />
        )}

        {activeTable === 'jobs' && selectedJob && (
          <JobDetail job={selectedJob} customers={customers} onJobSelect={onJobSelect} onBuildQuote={() => navigate(`/quoting/${selectedJob.id}`)} />
        )}

        {activeTable === 'contracts' && selectedContract && (
          <ContractDetail contract={selectedContract} customers={customers} />
        )}

        {activeTable === 'invoices' && selectedInvoice && (
          <InvoiceDetail invoice={selectedInvoice} customers={customers} jobs={jobs} />
        )}

        {activeTable === 'campaigns' && <CampaignsView />}
      </div>

      {/* Pipeline preview pane */}
      {previewJob && (
        <div className="w-72 bg-bg-panel border-l border-border-subtle flex flex-col shrink-0 shadow-2xl">
          <div className="p-4 border-b border-border-subtle bg-bg-card flex justify-between items-center">
            <h3 className="font-bold text-text-main text-xs uppercase tracking-widest">Job Preview</h3>
            <button onClick={() => setPreviewJob(null)} className="text-text-muted hover:text-text-main text-xs">✕</button>
          </div>
          <div className="p-4 flex-1 overflow-y-auto space-y-4">
            <Field label="Job" value={previewJob.title} />
            <Field label="Customer" value={customers.find(c => c.id === previewJob.customerId)?.name || '—'} />
            <Field label="Date" value={previewJob.date} />
            <Field label="Price" value={<span className="text-accent-green font-black">${previewJob.price}</span>} />
            <Field label="Status" value={<Badge label={statusLabel(previewJob.status)} color={statusColor(previewJob.status)} />} />
            {previewJob.notes && <Field label="Notes" value={previewJob.notes} />}
          </div>
          <div className="p-4 border-t border-border-subtle space-y-2">
            {(previewJob.status === 'Quote' || previewJob.status === 'Lead') && (
              <button
                onClick={() => { navigate(`/quoting/${previewJob.id}`); setPreviewJob(null); }}
                className="w-full py-2 bg-white text-bg-dark text-[11px] font-black uppercase tracking-wider rounded-sm hover:bg-white/90 transition-colors flex items-center justify-center gap-2"
              >
                <Calculator size={12}/> Build Quote
              </button>
            )}
            <button
              onClick={() => { onJobSelect(previewJob.id); setPreviewJob(null); }}
              className="w-full py-2 border border-border-subtle text-[11px] font-bold text-text-muted uppercase tracking-wider rounded-sm hover:border-white/20 hover:text-text-main transition-colors flex items-center justify-center gap-2"
            >
              <Eye size={12}/> Open Job Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Overview view ────────────────────────────────────────────────────────────
function OverviewView({ onNavigate }: { onNavigate: (table: TableType, id?: string) => void }) {
  const { customers, jobs, contracts, invoices } = useApp();

  const openDeals = jobs.filter(j => j.status === 'Lead' || j.status === 'Quote' || j.status === 'Approved');
  const openPipelineValue = openDeals.reduce((s, j) => s + j.price, 0);

  const activeContracts = contracts.filter(c => c.status === 'Active');
  const arr = activeContracts.reduce((s, c) => s + c.value, 0);
  const mrr = arr / 12;

  const outstandingAR = invoices.filter(i => i.status === 'Sent' || i.status === 'Overdue').reduce((s, i) => s + i.amount, 0);
  const overdueAR     = invoices.filter(i => i.status === 'Overdue').reduce((s, i) => s + i.amount, 0);

  const wonStatuses = new Set(['Approved', 'Scheduled', 'Serviced', 'Payment Sent', 'Payment Received']);
  const wonJobs = jobs.filter(j => wonStatuses.has(j.status));
  const consideredCount = wonJobs.length + jobs.filter(j => j.status === 'Lead' || j.status === 'Quote').length;
  const winRate = consideredCount > 0 ? Math.round((wonJobs.length / consideredCount) * 100) : 0;
  const avgDealSize = wonJobs.length > 0 ? wonJobs.reduce((s, j) => s + j.price, 0) / wonJobs.length : 0;

  // Attention buckets
  const callbackCustomers = customers.filter(c => c.requiresCallback);
  const overdueInvoices   = invoices.filter(i => i.status === 'Overdue');
  const renewalsDue = contracts.filter(c => {
    if (c.status !== 'Active' || !c.endDate) return false;
    const days = (new Date(c.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return days < 60 && days > -30;
  });
  const onHold = jobs.filter(j => j.status === 'Exceptions');
  const attentionTotal = callbackCustomers.length + overdueInvoices.length + renewalsDue.length + onHold.length;

  // Recent activity from communications
  type Item = { ts: number; type: 'sms'|'email'; label: string; sub: string; jobId: string };
  const items: Item[] = [];
  jobs.forEach(j => {
    (j.communications ?? []).forEach(c => {
      items.push({
        ts: new Date(c.timestamp).getTime(),
        type: c.type,
        label: `${c.direction === 'inbound' ? 'Received' : 'Sent'}: ${c.content.slice(0, 60)}${c.content.length > 60 ? '…' : ''}`,
        sub: j.title,
        jobId: j.id,
      });
    });
  });
  items.sort((a, b) => b.ts - a.ts);
  const recent = items.slice(0, 8);

  // Funnel stages
  const stageDef = [
    { key: 'Lead',      label: 'Leads',     color: 'bg-accent-purple' },
    { key: 'Quote',     label: 'Quotes',    color: 'bg-accent-amber' },
    { key: 'Approved',  label: 'Approved',  color: 'bg-accent-orange' },
    { key: 'Scheduled', label: 'Scheduled', color: 'bg-white' },
    { key: 'Serviced',  label: 'Serviced',  color: 'bg-accent-cyan' },
  ] as const;
  const stages = stageDef.map(s => {
    const list = jobs.filter(j => j.status === s.key);
    return { ...s, count: list.length, value: list.reduce((sum, j) => sum + j.price, 0) };
  });
  const maxCount = Math.max(1, ...stages.map(s => s.count));

  return (
    <div className="p-5 space-y-5 max-w-6xl">
      <div>
        <h1 className="text-base font-black text-text-main uppercase tracking-tight">CRM Overview</h1>
        <p className="text-[11px] text-text-muted">Pipeline, recurring revenue, AR and customer health at a glance.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-5 gap-2">
        <KpiBox label="Open Pipeline"     value={fmtMoneyShort(openPipelineValue)} accent="text-accent-amber" sublabel={`${openDeals.length} open deals`} />
        <KpiBox label="MRR (Contracts)"   value={fmtMoneyShort(mrr)}               accent="text-accent-green" sublabel={`${activeContracts.length} active · ${fmtMoneyShort(arr)}/yr`} />
        <KpiBox label="Outstanding AR"    value={fmtMoneyShort(outstandingAR)}     accent={overdueAR > 0 ? 'text-accent-red' : 'text-text-main'} sublabel={overdueAR > 0 ? `${fmtMoneyShort(overdueAR)} overdue` : 'On track'} />
        <KpiBox label="Win Rate"          value={`${winRate}%`}                    sublabel={`${wonJobs.length} won · ${consideredCount} total`} />
        <KpiBox label="Avg Deal Size"     value={fmtMoneyShort(avgDealSize)}       sublabel="From won jobs" />
      </div>

      {/* Funnel */}
      <section className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
        <div className="px-4 py-2 border-b border-border-subtle bg-bg-card flex justify-between items-center">
          <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Job Lifecycle Funnel</span>
          <button onClick={() => onNavigate('pipelines')} className="text-[10px] text-text-muted hover:text-text-main flex items-center gap-1">
            View pipelines <ChevronRight size={10}/>
          </button>
        </div>
        <div className="p-4 space-y-2">
          {stages.map(s => (
            <div key={s.key} className="flex items-center gap-3">
              <span className="w-20 text-[10px] uppercase tracking-wider text-text-muted shrink-0">{s.label}</span>
              <div className="flex-1 h-5 bg-bg-dark rounded-sm relative overflow-hidden border border-border-subtle">
                <div className={`h-full ${s.color} opacity-30`} style={{ width: `${(s.count / maxCount) * 100}%` }} />
                <div className="absolute inset-0 flex items-center px-2 text-[10px] font-bold text-text-main">
                  {s.count} {s.count === 1 ? 'deal' : 'deals'}
                </div>
              </div>
              <span className="w-20 text-right text-[10px] font-bold text-text-main shrink-0">{fmtMoneyShort(s.value)}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4">
        {/* Needs Attention */}
        <section className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
          <div className="px-4 py-2 border-b border-border-subtle bg-bg-card flex justify-between items-center">
            <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-1.5">
              <AlertTriangle size={10} className="text-accent-amber"/> Needs Attention
            </span>
            <span className="text-[10px] text-text-muted">{attentionTotal} item{attentionTotal === 1 ? '' : 's'}</span>
          </div>
          <div className="divide-y divide-border-subtle">
            {callbackCustomers.length > 0 && (
              <AttentionBlock
                title={`${callbackCustomers.length} customer${callbackCustomers.length > 1 ? 's' : ''} need${callbackCustomers.length > 1 ? '' : 's'} a callback`}
                icon={<Phone size={11} className="text-accent-red"/>}
                onClick={() => onNavigate('customers')}
                items={callbackCustomers.slice(0, 3).map(c => ({ id: c.id, primary: c.name, secondary: c.callbackNote ?? c.phone }))}
              />
            )}
            {overdueInvoices.length > 0 && (
              <AttentionBlock
                title={`${overdueInvoices.length} overdue invoice${overdueInvoices.length > 1 ? 's' : ''} (${fmtMoney(overdueAR)})`}
                icon={<DollarSign size={11} className="text-accent-red"/>}
                onClick={() => onNavigate('invoices', overdueInvoices[0]?.id)}
                items={overdueInvoices.slice(0, 3).map(i => ({
                  id: i.id,
                  primary: `INV-${i.id.toUpperCase()} · ${customers.find(c => c.id === i.customerId)?.name ?? '—'}`,
                  secondary: `${fmtMoney(i.amount)} · due ${i.dueDate}`,
                }))}
              />
            )}
            {renewalsDue.length > 0 && (
              <AttentionBlock
                title={`${renewalsDue.length} contract${renewalsDue.length > 1 ? 's' : ''} up for renewal`}
                icon={<RefreshCw size={11} className="text-accent-amber"/>}
                onClick={() => onNavigate('contracts', renewalsDue[0]?.id)}
                items={renewalsDue.slice(0, 3).map(c => ({ id: c.id, primary: c.title, secondary: `Ends ${c.endDate}` }))}
              />
            )}
            {onHold.length > 0 && (
              <AttentionBlock
                title={`${onHold.length} job${onHold.length > 1 ? 's' : ''} on hold`}
                icon={<Clock size={11} className="text-accent-amber"/>}
                onClick={() => onNavigate('pipelines')}
                items={onHold.slice(0, 3).map(j => ({ id: j.id, primary: j.title, secondary: j.problemDescription ?? 'Exception' }))}
              />
            )}
            {attentionTotal === 0 && (
              <div className="p-6 text-center text-[11px] text-text-muted italic flex items-center justify-center gap-2">
                <CheckCircle size={12} className="text-accent-green"/> All clear
              </div>
            )}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
          <div className="px-4 py-2 border-b border-border-subtle bg-bg-card text-[10px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-1.5">
            <Activity size={10}/> Recent Activity
          </div>
          {recent.length === 0 && <div className="p-6 text-center text-[11px] text-text-muted italic">No recent activity.</div>}
          {recent.map((it, idx) => (
            <div
              key={idx}
              className="px-4 py-2.5 border-b border-border-subtle last:border-0 flex gap-3 hover:bg-bg-card cursor-pointer transition-colors"
              onClick={() => onNavigate('jobs', it.jobId)}
            >
              <div className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${it.type === 'sms' ? 'bg-accent-blue/20' : 'bg-accent-purple/20'}`}>
                {it.type === 'sms' ? <MessageSquare size={9} className="text-accent-blue" /> : <Mail size={9} className="text-accent-purple" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] text-text-main truncate">{it.label}</div>
                <div className="text-[10px] text-text-muted truncate">{it.sub} · {timeAgo(it.ts)}</div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function AttentionBlock({ title, icon, onClick, items }: { title: string; icon: React.ReactNode; onClick: () => void; items: { id: string; primary: string; secondary: string }[] }) {
  return (
    <div className="p-3 hover:bg-bg-card cursor-pointer transition-colors" onClick={onClick}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-[11px] font-bold text-text-main">{title}</span>
        <ChevronRight size={11} className="ml-auto text-text-muted"/>
      </div>
      <div className="space-y-1 pl-5">
        {items.map(it => (
          <div key={it.id} className="text-[10px] text-text-muted truncate">
            <span className="text-text-main font-medium">{it.primary}</span> — {it.secondary}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Customer Detail (tabbed) ─────────────────────────────────────────────────
type CustomerTab = 'overview' | 'activity' | 'jobs' | 'contracts' | 'invoices' | 'sites';

function CustomerDetail({
  customer, stage, jobs, contracts, invoices, onJobSelect,
}: {
  customer: Customer; stage: LifecycleStage;
  jobs: Job[]; contracts: Contract[]; invoices: Invoice[];
  onJobSelect: (id: string) => void;
}) {
  const [tab, setTab] = useState<CustomerTab>('overview');
  const custJobs      = jobs.filter(j => j.customerId === customer.id);
  const custContracts = contracts.filter(c => c.customerId === customer.id);
  const custInvoices  = invoices.filter(i => i.customerId === customer.id);
  const totalPaid = custInvoices.filter(i => i.status === 'Paid').reduce((s, i) => s + i.amount, 0);
  const openJobs  = custJobs.filter(j => ['Lead','Quote','Approved','Scheduled'].includes(j.status));
  const activeContracts = custContracts.filter(c => c.status === 'Active');
  const meta = LIFECYCLE_META[stage];
  const sites = customer.sites ?? [];

  const tabs: { id: CustomerTab; label: string; count?: number }[] = [
    { id: 'overview',  label: 'Overview' },
    { id: 'activity',  label: 'Activity' },
    { id: 'jobs',      label: 'Jobs',      count: custJobs.length },
    { id: 'contracts', label: 'Contracts', count: custContracts.length },
    { id: 'invoices',  label: 'Invoices',  count: custInvoices.length },
    ...(sites.length > 0 ? [{ id: 'sites' as const, label: 'Sites', count: sites.length }] : []),
  ];

  return (
    <div className="p-5 space-y-4 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h2 className="text-xl font-black text-text-main">{customer.name}</h2>
            <Badge label={meta.label} color={meta.color} />
            {customer.isGrandfathered && <Badge label="Grandfathered" color="text-accent-amber bg-accent-amber/10 border-accent-amber/30" />}
            {customer.requiresCallback && <Badge label="Callback Required" color="text-accent-red bg-accent-red/10 border-accent-red/30" />}
          </div>
          <div className="text-sm text-text-muted">
            {customer.contactName !== customer.name && <span>{customer.contactName} · </span>}
            <span>{customer.phone}</span>
            {customer.email && <span> · {customer.email}</span>}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button className="px-3 py-1.5 border border-border-subtle rounded-sm text-xs font-bold text-text-muted hover:text-text-main hover:border-white/20 transition-colors flex items-center gap-1.5"><Phone size={12}/> Call</button>
          <button className="px-3 py-1.5 border border-border-subtle rounded-sm text-xs font-bold text-text-muted hover:text-text-main hover:border-white/20 transition-colors flex items-center gap-1.5"><MessageSquare size={12}/> Text</button>
          <button className="px-3 py-1.5 bg-white text-bg-dark rounded-sm text-xs font-black hover:bg-white/90 transition-colors flex items-center gap-1.5"><Plus size={12}/> New Job</button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-2">
        <KpiBox label="Total Paid" value={fmtMoney(totalPaid)} accent="text-accent-green" sublabel={`${custInvoices.filter(i=>i.status==='Paid').length} invoices`} />
        <KpiBox label="Open Jobs"  value={openJobs.length}     sublabel={`${custJobs.length} lifetime`} />
        <KpiBox label="Contracts"  value={activeContracts.length} sublabel={activeContracts.length ? `${fmtMoneyShort(activeContracts.reduce((s,c)=>s+c.value,0))}/yr` : 'None'} />
        <KpiBox label="Credit"     value={`$${customer.creditBalance}`} accent={customer.creditBalance > 0 ? 'text-accent-green' : 'text-text-muted'} />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border-subtle overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors border-b-2 -mb-px shrink-0 ${
              tab === t.id ? 'text-white border-white' : 'text-text-muted border-transparent hover:text-text-main'
            }`}
          >
            {t.label}{typeof t.count === 'number' && <span className="ml-1.5 text-[9px] text-text-muted">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'overview'  && <CustomerOverview customer={customer} />}
      {tab === 'activity'  && <CustomerActivity customer={customer} jobs={custJobs} invoices={custInvoices} />}
      {tab === 'jobs'      && <CustomerJobsTab jobs={custJobs} onJobSelect={onJobSelect} />}
      {tab === 'contracts' && <CustomerContractsTab contracts={custContracts} />}
      {tab === 'invoices'  && <CustomerInvoicesTab invoices={custInvoices} />}
      {tab === 'sites'     && <CustomerSitesTab sites={sites} />}
    </div>
  );
}

function CustomerOverview({ customer }: { customer: Customer }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
        <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Contact Info</div>
        <Field label="Phone" value={customer.phone} />
        {customer.email && <Field label="Email" value={customer.email} />}
        <Field label="Address" value={customer.address} />
        <Field label="Last Service" value={customer.lastServiceDate || '—'} />
        <Field label="Referral Code" value={<span className="font-mono text-text-main">{customer.referralCode}</span>} />
      </div>
      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
        <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Notes</div>
        <p className="text-sm text-text-main">{customer.notes || 'No notes.'}</p>
        {customer.callbackNote && (
          <div className="flex gap-2 p-2 bg-accent-red/5 border border-accent-red/20 rounded-sm">
            <AlertTriangle size={12} className="text-accent-red shrink-0 mt-0.5" />
            <p className="text-xs text-text-main">{customer.callbackNote}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CustomerActivity({ customer, jobs, invoices }: { customer: Customer; jobs: Job[]; invoices: Invoice[] }) {
  type ActItem =
    | { ts: number; kind: 'comm';    type: 'sms' | 'email'; direction: 'inbound' | 'outbound'; content: string; jobTitle: string }
    | { ts: number; kind: 'job';     status: string; title: string; price: number }
    | { ts: number; kind: 'invoice'; id: string; status: string; amount: number };

  const items: ActItem[] = [];
  jobs.forEach(j => {
    if (j.date) items.push({ ts: new Date(j.date).getTime(), kind: 'job', status: j.status, title: j.title, price: j.price });
    (j.communications ?? []).forEach(c => {
      items.push({ ts: new Date(c.timestamp).getTime(), kind: 'comm', type: c.type, direction: c.direction, content: c.content, jobTitle: j.title });
    });
  });
  invoices.forEach(i => {
    items.push({ ts: new Date(i.issueDate).getTime(), kind: 'invoice', id: i.id, status: i.status, amount: i.amount });
  });
  items.sort((a, b) => b.ts - a.ts);

  if (items.length === 0) {
    return <div className="bg-bg-panel border border-border-subtle rounded-sm p-8 text-center text-[11px] text-text-muted italic">No activity yet for {customer.name}.</div>;
  }

  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      <div className="relative">
        {items.map((it, idx) => (
          <div key={idx} className="flex gap-3 px-4 py-3 border-b border-border-subtle last:border-0">
            <div className="shrink-0 w-6 flex justify-center">
              {it.kind === 'comm' && (
                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${it.type === 'sms' ? 'bg-accent-blue/20' : 'bg-accent-purple/20'}`}>
                  {it.type === 'sms' ? <MessageSquare size={9} className="text-accent-blue"/> : <Mail size={9} className="text-accent-purple"/>}
                </div>
              )}
              {it.kind === 'job' && (
                <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
                  <CheckCircle size={9} className="text-text-main"/>
                </div>
              )}
              {it.kind === 'invoice' && (
                <div className="w-5 h-5 rounded-full bg-accent-green/20 flex items-center justify-center">
                  <DollarSign size={9} className="text-accent-green"/>
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              {it.kind === 'comm' && (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {it.direction === 'inbound' ? 'Received' : 'Sent'} · {it.type.toUpperCase()} · {it.jobTitle}
                  </div>
                  <div className="text-xs text-text-main">{it.content}</div>
                </>
              )}
              {it.kind === 'job' && (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Job · {statusLabel(it.status)}</div>
                  <div className="text-xs text-text-main">{it.title} <span className="text-text-muted">· ${it.price}</span></div>
                </>
              )}
              {it.kind === 'invoice' && (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Invoice {it.status}</div>
                  <div className="text-xs text-text-main">INV-{it.id.toUpperCase()} <span className="text-text-muted">· ${it.amount}</span></div>
                </>
              )}
              <div className="text-[10px] text-text-muted mt-0.5">{new Date(it.ts).toLocaleString()} · {timeAgo(it.ts)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomerJobsTab({ jobs, onJobSelect }: { jobs: Job[]; onJobSelect: (id: string) => void }) {
  if (jobs.length === 0) return <div className="bg-bg-panel border border-border-subtle rounded-sm p-8 text-center text-[11px] text-text-muted italic">No jobs yet.</div>;
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      {jobs.map(j => (
        <div key={j.id} className="flex items-center justify-between px-4 py-3 border-b border-border-subtle last:border-0 hover:bg-bg-card transition-colors cursor-pointer" onClick={() => onJobSelect(j.id)}>
          <div className="min-w-0">
            <div className="text-sm font-bold text-text-main truncate">{j.title}</div>
            <div className="text-xs text-text-muted">{j.date ?? 'Unscheduled'}</div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Badge label={statusLabel(j.status)} color={statusColor(j.status)} />
            <span className="font-bold text-text-main text-sm">${j.price}</span>
            <ChevronRight size={14} className="text-text-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomerContractsTab({ contracts }: { contracts: Contract[] }) {
  if (contracts.length === 0) return <div className="bg-bg-panel border border-border-subtle rounded-sm p-8 text-center text-[11px] text-text-muted italic">No contracts.</div>;
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      {contracts.map(c => (
        <div key={c.id} className="flex items-center justify-between px-4 py-3 border-b border-border-subtle last:border-0">
          <div className="min-w-0">
            <div className="text-sm font-bold text-text-main truncate">{c.title}</div>
            <div className="text-xs text-text-muted">{c.frequency} · {c.startDate} → {c.endDate}</div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Badge label={c.status} color={c.status === 'Active' ? 'text-accent-green bg-accent-green/10 border-accent-green/30' : 'text-text-muted bg-bg-dark border-border-subtle'} />
            <span className="font-bold text-accent-green text-sm">{fmtMoney(c.value)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomerInvoicesTab({ invoices }: { invoices: Invoice[] }) {
  if (invoices.length === 0) return <div className="bg-bg-panel border border-border-subtle rounded-sm p-8 text-center text-[11px] text-text-muted italic">No invoices.</div>;
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      {invoices.map(i => (
        <div key={i.id} className="flex items-center justify-between px-4 py-3 border-b border-border-subtle last:border-0">
          <div className="min-w-0">
            <div className="text-sm font-bold text-text-main truncate">INV-{i.id.toUpperCase()}</div>
            <div className="text-xs text-text-muted">Issued {i.issueDate} · Due {i.dueDate}</div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Badge label={i.status} color={invoiceColor(i.status)} />
            <span className="font-bold text-text-main text-sm">${i.amount}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomerSitesTab({ sites }: { sites: NonNullable<Customer['sites']> }) {
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      <div className="px-4 py-2 border-b border-border-subtle bg-bg-card text-[10px] font-bold text-text-muted uppercase tracking-widest flex justify-between items-center">
        <span>Service Sites · {sites.length}</span>
        <button className="text-text-muted hover:text-text-main flex items-center gap-1 text-[10px]"><Plus size={10}/> Add Site</button>
      </div>
      {sites.map(site => (
        <div key={site.id} className="px-4 py-3 border-b border-border-subtle last:border-0">
          <div className="flex items-start justify-between mb-1">
            <div className="min-w-0">
              <div className="text-sm font-bold text-text-main flex items-center gap-1.5"><MapPin size={11} className="text-text-muted"/> {site.label}</div>
              <div className="text-[11px] text-text-muted ml-4">{site.address}</div>
            </div>
            {site.gateCode && (
              <span className="text-[9px] font-mono uppercase tracking-wider bg-bg-dark border border-border-subtle px-1.5 py-0.5 rounded-sm text-text-muted shrink-0">
                Gate {site.gateCode}
              </span>
            )}
          </div>
          {(site.hazards || site.parkingNotes) && (
            <div className="mt-2 pt-2 border-t border-border-subtle/50 grid grid-cols-2 gap-2 text-[11px]">
              {site.hazards && <div className="flex gap-1.5"><AlertTriangle size={10} className="text-accent-amber shrink-0 mt-0.5"/><span className="text-text-muted">{site.hazards}</span></div>}
              {site.parkingNotes && <div className="text-text-muted">📍 {site.parkingNotes}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Job / Contract / Invoice details (preserved) ─────────────────────────────
function JobDetail({ job, customers, onJobSelect, onBuildQuote }: any) {
  const customer = customers.find((c: any) => c.id === job.customerId);
  const isQuoteStage = job.status === 'Quote' || job.status === 'Lead';

  return (
    <div className="p-5 space-y-5 max-w-2xl">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-text-main mb-1">{job.title}</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge label={statusLabel(job.status)} color={statusColor(job.status)} />
            <span className="text-xs text-text-muted">{job.date}</span>
            {job.type === 'Time-Sensitive' && <Badge label="Time-Sensitive" color="text-accent-amber bg-accent-amber/10 border-accent-amber/30" />}
          </div>
        </div>
        {isQuoteStage && (
          <button
            onClick={onBuildQuote}
            className="flex items-center gap-2 px-4 py-2 bg-white text-bg-dark rounded-sm text-xs font-black uppercase tracking-wider hover:bg-white/90 transition-colors"
          >
            <Calculator size={14}/> Build Quote
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Job Details</div>
          <Field label="Customer" value={customer?.name} />
          <Field label="Address" value={customer?.address} />
          <Field label="Est. Time" value={`${job.estimatedTime} min`} />
          <Field label="Drive Time" value={`${job.estimatedDriveTime} min est.`} />
        </div>
        <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Financials</div>
          <Field label="Quoted Price" value={<span className="font-black text-accent-green text-base">${job.price}</span>} />
          {job.actualTime && <Field label="Actual Time" value={`${job.actualTime} min`} />}
        </div>
      </div>

      {job.notes && (
        <div className="bg-bg-panel border border-border-subtle rounded-sm p-4">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Notes</div>
          <p className="text-sm text-text-main">{job.notes}</p>
        </div>
      )}

      {job.communications?.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
          <div className="px-4 py-2 border-b border-border-subtle bg-bg-card text-[10px] font-bold text-text-muted uppercase tracking-widest">Communications</div>
          {job.communications.map((c: any, i: number) => (
            <div key={i} className={`flex gap-3 px-4 py-3 border-b border-border-subtle last:border-0 ${c.direction === 'inbound' ? '' : 'bg-bg-card/40'}`}>
              <div className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${c.type === 'sms' ? 'bg-accent-blue/20' : 'bg-accent-purple/20'}`}>
                {c.type === 'sms' ? <MessageSquare size={9} className="text-accent-blue" /> : <Mail size={9} className="text-accent-purple" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{c.direction === 'outbound' ? 'Sent' : 'Received'}</span>
                  <span className="text-[10px] text-text-muted font-mono">{new Date(c.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-xs text-text-main">{c.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => onJobSelect(job.id)}
        className="flex items-center gap-2 text-xs font-bold text-text-muted hover:text-text-main border border-border-subtle hover:border-white/20 px-4 py-2 rounded-sm transition-colors"
      >
        <Eye size={13}/> Open Full Job Details
      </button>
    </div>
  );
}

function ContractDetail({ contract, customers }: any) {
  const customer = customers.find((c: any) => c.id === contract.customerId);
  return (
    <div className="p-5 space-y-5 max-w-xl">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-text-main mb-1">{contract.title}</h2>
          <div className="flex items-center gap-2">
            <Badge label={contract.status} color={contract.status === 'Active' ? 'text-accent-green bg-accent-green/10 border-accent-green/30' : 'text-text-muted bg-bg-dark border-border-subtle'} />
            <Badge label={contract.frequency} color="text-text-muted bg-bg-panel border-border-subtle" />
          </div>
        </div>
        {contract.status === 'Active' && (
          <button className="px-3 py-2 bg-white text-bg-dark rounded-sm text-xs font-black uppercase tracking-wider hover:bg-white/90 transition-colors flex items-center gap-2">
            <Plus size={12}/> Generate Next Job
          </button>
        )}
      </div>

      {contract.nextRunDate && (
        <div className="bg-accent-blue/5 border border-accent-blue/20 rounded-sm p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center">
            <span className="text-accent-blue text-lg font-black">→</span>
          </div>
          <div>
            <div className="text-[10px] text-accent-blue uppercase tracking-wider font-bold">Next Service Due</div>
            <div className="text-sm font-bold text-text-main">{new Date(contract.nextRunDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          </div>
        </div>
      )}

      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
        <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Details</div>
        <Field label="Customer" value={customer?.name} />
        <Field label="Annual Value" value={<span className="text-accent-green font-black">${contract.value.toLocaleString()}</span>} />
        <Field label="Start" value={contract.startDate} />
        <Field label="End" value={contract.endDate} />
      </div>
    </div>
  );
}

function InvoiceDetail({ invoice, customers, jobs }: any) {
  const customer = customers.find((c: any) => c.id === invoice.customerId);
  const job = jobs.find((j: any) => j.id === invoice.jobId);
  return (
    <div className="p-5 space-y-5 max-w-xl">
      <div>
        <h2 className="text-xl font-black text-text-main mb-1">INV-{invoice.id.toUpperCase()}</h2>
        <Badge label={invoice.status} color={invoiceColor(invoice.status)} />
      </div>
      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-3">
        <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Invoice Details</div>
        <Field label="Customer" value={customer?.name} />
        <Field label="Job" value={job?.title} />
        <Field label="Amount" value={<span className="text-accent-green font-black text-lg">${invoice.amount}</span>} />
        <Field label="Issued" value={invoice.issueDate} />
        <Field label="Due" value={invoice.dueDate} />
      </div>
    </div>
  );
}

// ─── Campaigns ────────────────────────────────────────────────────────────────
function CampaignsView() {
  const { customers } = useApp();
  const [filter, setFilter] = useState('grandfathered');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const targets: Customer[] = filter === 'grandfathered'
    ? customers.filter(c => c.isGrandfathered)
    : filter === 'callback'
    ? customers.filter(c => c.requiresCallback)
    : customers;

  return (
    <div className="p-5 max-w-2xl space-y-5">
      <div>
        <h2 className="text-base font-black text-text-main uppercase tracking-tight mb-1">Bulk Messaging</h2>
        <p className="text-xs text-text-muted">Send SMS to targeted customer segments.</p>
      </div>

      <div className="bg-bg-panel border border-border-subtle rounded-sm p-4 space-y-4">
        <div>
          <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">1. Audience</label>
          <select
            value={filter}
            onChange={e => { setFilter(e.target.value); setSent(false); }}
            className="w-full bg-bg-dark border border-border-subtle rounded-sm p-2 text-sm text-text-main focus:border-white/30 focus:outline-none"
          >
            <option value="all">All Customers ({customers.length})</option>
            <option value="grandfathered">Grandfathered Pricing ({customers.filter(c => c.isGrandfathered).length})</option>
            <option value="callback">Callback Required ({customers.filter(c => c.requiresCallback).length})</option>
          </select>
          <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-text-main bg-white/5 border border-white/10 px-2.5 py-1 rounded-sm">
            <Users size={11}/> {targets.length} recipients
          </div>
        </div>

        <div>
          <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">2. Message</label>
          <textarea
            value={message}
            onChange={e => { setMessage(e.target.value); setSent(false); }}
            placeholder="Type your message…"
            className="w-full h-32 bg-bg-dark border border-border-subtle rounded-sm p-3 text-sm text-text-main focus:border-white/30 focus:outline-none resize-none"
          />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-text-muted">{message.length} chars</span>
            <span className="text-[10px] text-text-muted">{Math.ceil(message.length / 160)} SMS segment{Math.ceil(message.length / 160) !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-border-subtle">
          {sent
            ? <span className="text-xs text-accent-green flex items-center gap-1.5"><CheckCircle size={12}/> Sent to {targets.length} customers</span>
            : <span className="text-xs text-text-muted italic">Messages sent as SMS to primary number</span>
          }
          <button
            disabled={!message.trim()}
            onClick={() => setSent(true)}
            className="flex items-center gap-2 px-5 py-2 bg-white text-bg-dark text-xs font-black uppercase tracking-wider rounded-sm hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={12}/> Send to {targets.length}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Pipeline ─────────────────────────────────────────────────────────────────
function Pipeline({ title, columns, jobs, onCardClick }: any) {
  const totalValue = jobs.reduce((s: number, j: any) => s + (j.price ?? 0), 0);
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border-subtle bg-bg-card flex justify-between items-center">
        <h2 className="text-xs font-black text-text-main tracking-widest uppercase">{title}</h2>
        <div className="text-[10px] text-text-muted flex items-center gap-3">
          <span><span className="font-bold text-text-main">{jobs.length}</span> deal{jobs.length === 1 ? '' : 's'}</span>
          <span><span className="font-bold text-text-main">{fmtMoneyShort(totalValue)}</span> total</span>
        </div>
      </div>
      <div className="flex gap-3 p-3 overflow-x-auto">
        {columns.map((col: any) => {
          const colJobs = jobs.filter((j: any) => j.pipelineStatus === col.id);
          const colValue = colJobs.reduce((s: number, j: any) => s + (j.price ?? 0), 0);
          return (
            <div key={col.id} className="w-56 flex-shrink-0 flex flex-col bg-bg-dark border border-border-subtle rounded-sm overflow-hidden">
              <div className={`px-3 py-2 border-b-2 ${col.color}`}>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest">{col.title}</span>
                  <span className="text-[10px] bg-bg-panel border border-border-subtle text-text-muted px-1.5 py-0.5 rounded-sm">{colJobs.length}</span>
                </div>
                <div className="text-[10px] font-bold text-text-main mt-0.5">{fmtMoneyShort(colValue)}</div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[180px]">
                {colJobs.length === 0 && <div className="text-[10px] text-text-muted italic text-center mt-6">Empty</div>}
                {colJobs.map((job: any) => <PipelineCard key={job.id} job={job} onClick={() => onCardClick(job)} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PipelineCard({ job, onClick }: any) {
  const { customers } = useApp();
  const customer = customers.find(c => c.id === job.customerId);
  const isQuoteStage = job.status === 'Quote' || job.status === 'Lead';
  return (
    <div
      onClick={onClick}
      className="bg-bg-panel p-3 rounded-sm border border-border-subtle cursor-pointer hover:border-white/20 transition-colors group"
    >
      <div className="text-[11px] font-bold text-text-main truncate mb-1 group-hover:text-white">{job.title}</div>
      <div className="text-[10px] text-text-muted mb-2 truncate">{customer?.name}</div>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-text-main">${job.price}</span>
        <div className="flex items-center gap-1">
          {isQuoteStage && <Calculator size={9} className="text-accent-amber" />}
          <ChevronRight size={10} className="text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    </div>
  );
}

// ─── Small reusable components ────────────────────────────────────────────────
function FilterChips({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm border transition-colors ${
            value === v ? 'bg-white/10 text-white border-white/20' : 'bg-bg-dark text-text-muted border-border-subtle hover:text-text-main'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-[10px] text-text-muted uppercase tracking-wider font-bold shrink-0">{label}</span>
      <span className="text-xs text-text-main text-right">{value}</span>
    </div>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`text-[9px] px-1.5 py-0.5 rounded-sm uppercase tracking-wider font-bold border ${color}`}>{label}</span>
  );
}

function KpiBox({ label, value, accent, sublabel }: { label: string; value: any; accent?: string; sublabel?: string }) {
  return (
    <div className="bg-bg-panel border border-border-subtle rounded-sm p-3">
      <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-lg font-black ${accent || 'text-text-main'}`}>{value}</div>
      {sublabel && <div className="text-[10px] text-text-muted mt-0.5">{sublabel}</div>}
    </div>
  );
}

function RecordRow({ selected, onClick, title, sub, badge, flag }: any) {
  return (
    <div
      onClick={onClick}
      className={`px-4 py-3 border-b border-border-subtle cursor-pointer transition-colors ${
        selected ? 'bg-white/5 border-l-2 border-l-white/30' : 'hover:bg-bg-card border-l-2 border-l-transparent'
      }`}
    >
      <div className="flex justify-between items-start mb-0.5 gap-2">
        <span className="text-xs font-bold text-text-main truncate flex items-center gap-1.5 min-w-0">{flag}{title}</span>
        <span className="shrink-0">{badge}</span>
      </div>
      <div className="text-[10px] text-text-muted truncate">{sub}</div>
    </div>
  );
}

function NavSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-2">
      <div className="px-4 py-1.5 text-[9px] text-text-muted uppercase font-bold tracking-widest border-b border-border-subtle/50 mb-1">{label}</div>
      {children}
    </div>
  );
}

function NavBtn({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold transition-all text-left ${
        active
          ? 'bg-white/8 text-white border-r-2 border-r-white/30'
          : 'text-text-muted hover:text-text-main hover:bg-bg-dark border-r-2 border-r-transparent'
      }`}
    >
      {icon}{label}
    </button>
  );
}

function Plus({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;
}

// Use canonical status labels & colors from statusLabels.ts
const statusColor = statusClass;
